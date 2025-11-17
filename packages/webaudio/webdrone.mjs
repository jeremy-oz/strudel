import { logger } from 'superdough';
import { loadBuffer } from 'superdough';
import { createFilter, gainNode, getCompressor, getDistortion, getLfo, effectSend } from 'superdough';
import { getAudioContext, getWorklet } from 'superdough';
import { DEFAULT_MAX_POLYPHONY } from 'superdough';
import { getDefaultValue } from 'superdough';
import { mapChannelNumbers } from 'superdough';
import { applyGainCurve } from 'superdough';
import { getSound } from 'superdough';
import { getFilterType } from 'superdough';
import { getAnalyserById } from 'superdough';
import { midiToFreq, nanFallback, cycleToSeconds } from 'superdough/util.mjs';
import * as sd from 'superdough';

let audioBusses = {};
let maxPolyphony = DEFAULT_MAX_POLYPHONY;
let activeSoundSources = new Map();

// Utility Functions

export function GetIndexedValue(value, name, index, defaultValue) {
  var val = value[name + index];
  if (val === undefined) val = defaultValue;
  return val;
}

export function getModulator(t, type, frequency) {
  let o = getAudioContext().createOscillator();
  o.type = type;
  o.frequency.value = frequency;
  o.start(t);
  return {
    node: o,
    frequency: o.frequency,
    stop: (time) => {
      o.stop(time);
    },
    triggerRelease: (time) => {
      // envGain?.stop(time);
    },
  };
}

export function modulateParameterWithAdsr(param, type, a, d, s, r, depth, t, duration, audioNodes) {
  let offset = param.value;
  if (type.startsWith('exp')) {
    if (s == 0) s = 0.001;
    if (offset == 0) offset = 0.001;
    if (depth == 0) depth = 0.001;
    param.exponentialRampToValueAtTime(depth + offset, t + a);
    if (d > 0) param.exponentialRampToValueAtTime(depth * s + offset, t + a + d);
    param.exponentialRampToValueAtTime(depth * s + offset, t + a + d);
    if (r > 0) {
      param.exponentialRampToValueAtTime(depth * s + offset, t + duration - r);
      param.exponentialRampToValueAtTime(offset, t + duration);
    }
  } else {
    param.linearRampToValueAtTime(depth + offset, t + a);
    if (d > 0) param.linearRampToValueAtTime(depth * s + offset, t + a + d);
    param.linearRampToValueAtTime(depth * s + offset, t + a + d);
    if (r > 0) {
      param.linearRampToValueAtTime(depth * s + offset, t + duration - r);
      param.linearRampToValueAtTime(offset, t + duration);
    }
  }
  return param;
}

export function modulateParameterWithLfo(param, type, freq, depth, t, audioNodes) {
  var lfo = getModulator(t, type, freq);
  var lfoGain = gainNode(depth);
  lfo.node.connect(lfoGain);
  lfoGain.connect(param);
  audioNodes.push(lfo.node);
  audioNodes.push(lfoGain);
  return lfo.node.frequency;
}

export function modulateParameterWithNode(param, node, depth, t, audioNodes) {
  var nodeGain = gainNode(depth);
  node.connect(nodeGain);
  nodeGain.connect(param);
  audioNodes.push(nodeGain);
  return node.gain;
}

export function processModulation(key, param, t, value, audioNodes) {
  let modulations = [];
  for (let i = 1; i < 100; i++) {
    let recursiveModulation = '';
    for (let count = 0; count < i; count++) recursiveModulation += 'nmod:';
    let val = value[recursiveModulation + key];
    if (Array.isArray(val)) {
      if (i > 1) param = modulations[modulations.length - 1];
      const dur = value.duration;
      let v = val[0];
      if (v.program === 'lfo') {
        const lfotype = v.type;
        var freq = parseFloat(v.freq);
        var note;
        if (v.note !== undefined) note = v.note;
        if (v.addnote !== undefined) {
          if (note === undefined) note = value.note;
          if (note !== undefined) note += parseFloat(v.addnote);
        }
        if (note !== undefined) freq = midiToFreq(note);
        if (v.addfreq !== undefined) freq += parseFloat(v.addfreq);
        const depth = parseFloat(v.depth);
        if (v.sync >= 0.5) freq = freq / dur;
        let m = modulateParameterWithLfo(param, lfotype, freq, depth, t, audioNodes);
        modulations.push(m);
      } else if (v.program === 'env') {
        const adsrtype = v.type;
        var a = parseFloat(v.attack);
        var d = parseFloat(v.decay);
        const s = parseFloat(v.sustain);
        var r = parseFloat(v.release);
        const depth = parseFloat(v.depth);
        if (v.sync >= 0.5) {
          a = a * dur;
          d = d * dur;
          r = r * dur;
        }
        let m = modulateParameterWithAdsr(param, adsrtype, a, d, s, r, depth, t, dur);
        modulations.push(m);
      } else if (v.program === 'bus') {
        let busId = parseInt(v.id);
        if (audioBusses[busId] !== undefined) {
          let depth = v.depth;
          let m = modulateParameterWithNode(param, audioBusses[busId], depth, t, audioNodes);
          modulations.push(m);
        } else console.warn('Audio bus ' + busId + ' is undefined.');
      } else if (v.program === 'orb') {
        const audioController = sd.getSuperdoughAudioController();
        let orbitId = parseInt(v.id);
        if (audioController.nodes[orbitId] !== undefined) {
          let depth = v.depth;
          let m = modulateParameterWithNode(param, audioController.nodes[orbitId].output, depth, t, audioNodes);
          modulations.push(m);
        } else console.warn('Orbit ' + orbitId + ' is undefined.');
      }
    } else break;
  }
}

// Engine

export const webdroneAudio = async (value, t, hapDuration, cps = 0.5, cycle = 0.5) => {
  const ac = getAudioContext();
  const audioController = sd.getSuperdoughAudioController();

  let { stretch } = value;
  if (stretch != null) {
    //account for phase vocoder latency
    const latency = 0.04;
    t = t - latency;
  }

  if (typeof value !== 'object') {
    throw new Error(
      `expected hap.value to be an object, but got "${value}". Hint: append .note() or .s() to the end`,
      'error',
    );
  }

  value.duration = hapDuration;

  // calculate absolute time
  if (t < ac.currentTime) {
    console.warn(
      `[superdough]: cannot schedule sounds in the past (target: ${t.toFixed(2)}, now: ${ac.currentTime.toFixed(2)})`,
    );
    return;
  }
  // destructure
  let {
    s = getDefaultValue('s'),
    bank,
    source,
    gain = getDefaultValue('gain'),
    postgain = getDefaultValue('postgain'),
    density = getDefaultValue('density'),
    duckorbit,
    duckonset,
    duckattack,
    duckdepth,
    // filters
    drive = 0.69,
    release = 0,
    //
    dry,
    delay = getDefaultValue('delay'),
    delayfeedback = getDefaultValue('delayfeedback'),
    delaysync = getDefaultValue('delaysync'),
    delaytime,
    orbit = getDefaultValue('orbit'),
    room,
    roomfade,
    roomlp,
    roomdim,
    roomsize,
    ir,
    irspeed,
    irbegin,
    i = getDefaultValue('i'),
    velocity = getDefaultValue('velocity'),
    analyze, // analyser wet
    fft = getDefaultValue('fft'), // fftSize 0 - 10
    abus,
    abusgain = 1,
    cut,
    nfreqmod,
    djf,
  } = value;

  delaytime = delaytime ?? cycleToSeconds(delaysync, cps);

  const orbitChannels = mapChannelNumbers(
    sd.multiChannelOrbits && orbit > 0 ? [orbit * 2 - 1, orbit * 2] : getDefaultValue('channels'),
  );

  const channels = value.channels != null ? mapChannelNumbers(value.channels) : orbitChannels;
  const orbitBus = audioController.getOrbit(orbit, channels);
  if (duckorbit != null) {
    audioController.duck(duckorbit, t, duckonset, duckattack, duckdepth);
  }

  gain = applyGainCurve(nanFallback(gain, 1));
  postgain = applyGainCurve(postgain);
  shapevol = applyGainCurve(shapevol);
  distortvol = applyGainCurve(distortvol);
  delay = applyGainCurve(delay);
  velocity = applyGainCurve(velocity);
  tremolodepth = applyGainCurve(tremolodepth);
  gain *= velocity; // velocity currently only multiplies with gain. it might do other things in the future

  const end = t + hapDuration;
  const endWithRelease = end + release;
  const chainID = Math.round(Math.random() * 1000000);

  // oldest audio nodes will be destroyed if maximum polyphony is exceeded
  for (let i = 0; i <= activeSoundSources.size - maxPolyphony; i++) {
    const ch = activeSoundSources.entries().next();
    const source = ch.value[1];
    const chainID = ch.value[0];
    const endTime = t + 0.25;
    source?.node?.gain?.linearRampToValueAtTime(0, endTime);
    source?.stop?.(endTime);
    activeSoundSources.delete(chainID);
  }

  var audioNodes = [];

  if (['-', '~', '_'].includes(s)) {
    return;
  }

  if (bank && s) {
    s = `${bank}_${s}`;
    value.s = s;
  }

  // get source AudioNode
  let soundHandle;
  let sourceNode;
  if (source) {
    sourceNode = source(t, value, hapDuration, cps);
  } else if (getSound(s)) {
    const { onTrigger } = getSound(s);
    const onEnded = () => {
      audioNodes.forEach((n) => {
        n?.disconnect();
        n?.stop?.(t);
      });
      activeSoundSources.delete(chainID);
    };
    soundHandle = await onTrigger(t, value, onEnded, cps);

    if (soundHandle) {
      sourceNode = soundHandle.node;

      if (cut !== undefined) {
        if (!Array.isArray(cut)) cut = [cut];
        soundHandle.cut = cut;
        for (let i = 0; i < cut.length; i++) {
          activeSoundSources.forEach((ch, id) => {
            if (ch.cut !== undefined && ch.cut.includes(cut[i])) {
              ch?.node?.gain?.setValueAtTime(0, t);
              ch?.stop?.(t + 0.1);
              activeSoundSources.delete(id);
            }
          });
        }
      }

      activeSoundSources.set(chainID, soundHandle);
    }
  } else {
    throw new Error(`sound ${s} not found! Is it loaded?`);
  }
  if (!sourceNode) {
    // if onTrigger does not return anything, we will just silently skip
    // this can be used for things like speed(0) in the sampler
    return;
  }

  if (ac.currentTime > t) {
    logger('[webaudio] skip hap: still loading', ac.currentTime - t);
    return;
  }

  if (nfreqmod !== undefined) {
    processModulation('nfreqmod', soundHandle.frequency, t, value, audioNodes);
  }

  let busGain;
  if (abus !== undefined) {
    busGain = gainNode(abusgain);
    audioNodes.push(busGain);
    const b = parseInt(abus);
    if (audioBusses[b] === undefined) {
      audioBusses[b] = gainNode(1);
      audioNodes.push(audioBusses[b]);
    }
    busGain.connect(audioBusses[b]);
  }

  const chain = []; // audio nodes that will be connected to each other sequentially
  chain.push(sourceNode);
  stretch !== undefined && chain.push(getWorklet(ac, 'phase-vocoder-processor', { pitchFactor: stretch }));

  const ftype = getFilterType(value.ftype);

  if (tremolosync != null) {
    value.tremolo = cps * tremolosync;
  }

  if (value.wtPosSynced != null) {
    value.wtPosRate /= cps;
  }

  if (value.wtWarpSynced != null) {
    value.wtWarpRate /= cps;
  }

  for (const [key, val] of Object.entries(value)) {
    var index = '';
    if (key.includes('_')) index = '_' + key.split('_')[1];
    if (key.startsWith('gain')) {
      var gNode = gainNode(val);
      processModulation(key, gNode.gain, t, value, audioNodes);
      chain.push(gNode);
    } else if (key.startsWith('cutoff')) {
      const lpParams = {};
      lpParams.frequency = val;
      lpParams.q = GetIndexedValue(value, 'resonance', index, undefined);
      lpParams.attack = GetIndexedValue(value, 'lpattack', index, undefined);
      lpParams.decay = GetIndexedValue(value, 'lpdecay', index, undefined);
      lpParams.sustain = GetIndexedValue(value, 'lpsustain', index, undefined);
      lpParams.release = GetIndexedValue(value, 'lprelease', index, undefined);
      lpParams.env = GetIndexedValue(value, 'lpenv', index, undefined);
      lpParams.anchor = GetIndexedValue(value, 'fanchor', index, undefined);
      lpParams.model = GetIndexedValue(value, 'ftype', index, ftype);
      lpParams.drive = GetIndexedValue(value, 'drive', index, drive);
      lpParams.rate = GetIndexedValue(value, 'lprate', index, undefined);
      lpParams.sync = GetIndexedValue(value, 'lpsync', index, undefined);
      lpParams.depth = GetIndexedValue(value, 'lpdepth', index, undefined);
      lpParams.shape = GetIndexedValue(value, 'lpshape', index, undefined);
      lpParams.dcoffset = GetIndexedValue(value, 'lpdc', index, undefined);
      lpParams.skew = GetIndexedValue(value, 'lpskew', index, undefined);
      lpParams.type = 'lowpass';
      let lp = createFilter(ac, t, end, lpParams, cps);
      processModulation(key, lp.frequency, t, value, audioNodes);
      processModulation('resonance' + index, lp.Q, t, value, audioNodes);
      if (lp.lfo !== undefined) {
        processModulation('lprate' + index, lp.lfo.parameters.get('frequency'), t, value, audioNodes);
        processModulation('lpdepth' + index, lp.lfo.parameters.get('depth'), t, value, audioNodes);
        processModulation('lpdc' + index, lp.lfo.parameters.get('dcoffset'), t, value, audioNodes);
        processModulation('lpskew' + index, lp.lfo.parameters.get('skew'), t, value, audioNodes);
      }
      chain.push(lp);
      // if (ftype === '24db') chain.push(lp);
    } else if (key.startsWith('hcutoff')) {
      const hpParams = {};
      hpParams.frequency = val;
      hpParams.q = GetIndexedValue(value, 'hresonance', index, undefined);
      hpParams.attack = GetIndexedValue(value, 'hpattack', index, undefined);
      hpParams.decay = GetIndexedValue(value, 'hpdecay', index, undefined);
      hpParams.sustain = GetIndexedValue(value, 'hpsustain', index, undefined);
      hpParams.release = GetIndexedValue(value, 'hprelease', index, undefined);
      hpParams.env = GetIndexedValue(value, 'hpenv', index, undefined);
      hpParams.anchor = GetIndexedValue(value, 'fanchor', index, undefined);
      hpParams.model = GetIndexedValue(value, 'ftype', index, ftype);
      hpParams.drive = GetIndexedValue(value, 'drive', index, drive);
      hpParams.rate = GetIndexedValue(value, 'hprate', index, undefined);
      hpParams.sync = GetIndexedValue(value, 'hpsync', index, undefined);
      hpParams.depth = GetIndexedValue(value, 'hpdepth', index, undefined);
      hpParams.shape = GetIndexedValue(value, 'hpshape', index, undefined);
      hpParams.dcoffset = GetIndexedValue(value, 'hpdc', index, undefined);
      hpParams.skew = GetIndexedValue(value, 'hpskew', index, undefined);
      hpParams.type = 'highpass';
      let hp = createFilter(ac, t, end, hpParams, cps);
      processModulation(key, hp.frequency, t, value, audioNodes);
      processModulation('hresonance' + index, hp.Q, t, value, audioNodes);
      if (hp.lfo !== undefined) {
        processModulation('hprate' + index, hp.lfo.parameters.get('frequency'), t, value, audioNodes);
        processModulation('hpdepth' + index, hp.lfo.parameters.get('depth'), t, value, audioNodes);
        processModulation('hpdc' + index, hp.lfo.parameters.get('dcoffset'), t, value, audioNodes);
        processModulation('hpskew' + index, hp.lfo.parameters.get('skew'), t, value, audioNodes);
      }
      chain.push(hp);
      // if (ftype === '24db') chain.push(hp);
    } else if (key.startsWith('bandf')) {
      const bpParams = {};
      bpParams.frequency = val;
      bpParams.q = GetIndexedValue(value, 'bandq', index, undefined);
      bpParams.attack = GetIndexedValue(value, 'bpattack', index, undefined);
      bpParams.decay = GetIndexedValue(value, 'bpdecay', index, undefined);
      bpParams.sustain = GetIndexedValue(value, 'bpsustain', index, undefined);
      bpParams.release = GetIndexedValue(value, 'bprelease', index, undefined);
      bpParams.env = GetIndexedValue(value, 'bpenv', index, undefined);
      bpParams.anchor = GetIndexedValue(value, 'fanchor', index, undefined);
      bpParams.model = GetIndexedValue(value, 'ftype', index, ftype);
      bpParams.drive = GetIndexedValue(value, 'drive', index, drive);
      bpParams.rate = GetIndexedValue(value, 'bprate', index, undefined);
      bpParams.sync = GetIndexedValue(value, 'bpsync', index, undefined);
      bpParams.depth = GetIndexedValue(value, 'bpdepth', index, undefined);
      bpParams.shape = GetIndexedValue(value, 'bpshape', index, undefined);
      bpParams.dcoffset = GetIndexedValue(value, 'bpdc', index, undefined);
      bpParams.skew = GetIndexedValue(value, 'bpskew', index, undefined);
      bpParams.type = 'bandpass';
      let bp = createFilter(ac, t, end, bpParams, cps);
      processModulation(key, bp.frequency, t, value, audioNodes);
      processModulation('bandq' + index, bp.Q, t, value, audioNodes);
      if (bp.lfo !== undefined) {
        processModulation('bpprate' + index, bp.lfo.parameters.get('frequency'), t, value, audioNodes);
        processModulation('bpdepth' + index, bp.lfo.parameters.get('depth'), t, value, audioNodes);
        processModulation('bpdc' + index, bp.lfo.parameters.get('dcoffset'), t, value, audioNodes);
        processModulation('bpskew' + index, bp.lfo.parameters.get('skew'), t, value, audioNodes);
      }
      chain.push(bp);
      // if (ftype === '24db') chain.push(bp);
    } else if (key.startsWith('ndjfcutoff')) {
      var ndjfq = GetIndexedValue(value, 'ndjfresonance', index, 0.1);
      var ndjf = getWorklet(ac, 'djf-processor', { value: val, q: ndjfq });
      processModulation('ndjfcutoff' + index, ndjf.parameters.get('value'), t, value, audioNodes);
      processModulation('ndjfresonance' + index, ndjf.parameters.get('q'), t, value, audioNodes);
      chain.push(ndjf);
    } else if (key.startsWith('vowel')) {
      var vowelFilter = ac.createVowelFilter(val);
      chain.push(vowelFilter);
    } else if (key.startsWith('coarse')) {
      var coarse = val;
      var coarseNode = getWorklet(ac, 'coarse-processor', { coarse });
      processModulation(key, coarseNode.parameters.get('coarse'), t, value, audioNodes);
      chain.push(coarseNode);
    } else if (key.startsWith('crush')) {
      var crush = val;
      var crushNode = getWorklet(ac, 'crush-processor', { crush });
      processModulation(key, crushNode.parameters.get('crush'), t, value, audioNodes);
      chain.push(crushNode);
    } else if (key.startsWith('pan')) {
      var panner = ac.createStereoPanner();
      panner.pan.value = 2 * val - 1;
      chain.push(panner);
    } else if (key.startsWith('compressorThreshold')) {
      var compressorRatio = GetIndexedValue(value, 'compressorRatio', index, 0);
      var compressorKnee = GetIndexedValue(value, 'compressorKnee', index, 0);
      var compressorAttack = GetIndexedValue(value, 'compressorAttack', index, 0.001);
      var compressorRelease = GetIndexedValue(value, 'compressorRelease', index, 0.001);
      chain.push(getCompressor(ac, val, compressorRatio, compressorKnee, compressorAttack, compressorRelease));
    } else if (key.startsWith('eqlgain')) {
      let freq = GetIndexedValue(value, 'eqlfrequency', index, 100);
      let eql = new BiquadFilterNode(ac, { type: 'lowshelf', gain: val, frequency: freq });
      processModulation(key, eql.gain, t, value, audioNodes);
      processModulation('eqlfrequency' + index, eql.frequency, t, value, audioNodes);
      chain.push(eql);
    } else if (key.startsWith('eqhgain')) {
      let freq = GetIndexedValue(value, 'eqhfrequency', index, 5000);
      let eqh = new BiquadFilterNode(ac, { type: 'highshelf', gain: val, frequency: freq });
      processModulation(key, eqh.gain, t, value, audioNodes);
      processModulation('eqhfrequency' + index, eqh.frequency, t, value, audioNodes);
      chain.push(eqh);
    } else if (key.startsWith('eqmgain')) {
      let freq = GetIndexedValue(value, 'eqmfrequency', index, 1000);
      let q = GetIndexedValue(value, 'eqmq', index, 0.5);
      let eqm = new BiquadFilterNode(ac, { type: 'peaking', gain: val, frequency: freq, q: q });
      processModulation(key, eqm.gain, t, value, audioNodes);
      processModulation('eqmfrequency' + index, eqm.frequency, t, value, audioNodes);
      processModulation('eqmq' + index, eqm.q, t, value, audioNodes);
      chain.push(eqm);
    } else if (key === 'distort' || key.startsWith('distort_')) {
      var distort = val;
      var distortvol = GetIndexedValue(value, 'distortvol', index, getDefaultValue('distortvol'));
      var distorttype = GetIndexedValue(value, 'distorttype', index, getDefaultValue('distorttype'));
      var distortNode = getDistortion(distort, distortvol, distorttype);
      processModulation(key, distortNode.parameters.get('distort'), t, value, audioNodes);
      processModulation('distortvol' + index, distortNode.parameters.get('postgain'), t, value, audioNodes);
      chain.push(distortNode);
    } else if (key === 'shape' || key.startsWith('shape_')) {
      var shape = val;
      var shapevol = GetIndexedValue(value, 'shapevol', index, getDefaultValue('shapevol'));
      var shapeNode = getWorklet(ac, 'shape-processor', { shape, postgain: shapevol });
      processModulation(key, shapeNode.parameters.get('distort'), t, value, audioNodes);
      processModulation('shapevol' + index, shapeNode.parameters.get('postgain'), t, value, audioNodes);
      chain.push(shapeNode);
    } else if (key === 'phaser' || key.startsWith('phaser_')) {
      var phaserdepth = GetIndexedValue(value, 'phaserdepth', index);
      var phasersweep = GetIndexedValue(value, 'phasersweep', index, 0);
      var phasercenter = GetIndexedValue(value, 'phasercenter', index, 0);
      var phaserFX = sd.getPhaser(t, endWithRelease, val, phaserdepth, phasercenter, phasersweep);
      chain.push(phaserFX);
    } else if (key === 'tremolo' || key.startsWith('tremolo_')) {
      var tremolosync = GetIndexedValue(value, 'tremolosync', index, 0);
      var tremolodepth = GetIndexedValue(value, 'tremolodepth', index, 1);
      var tremoloskew = GetIndexedValue(value, 'tremoloskew', index, 0);
      var tremolophase = GetIndexedValue(value, 'tremolophase', index, 0);
      var tremoloshape = GetIndexedValue(value, 'tremoloshape', index, 0);
      var tremoloGain = Math.max(1 - tremolodepth, 0);
      var amGain = new GainNode(ac, { tremoloGain });
      var time = cycle / cps;
      var lfo = getLfo(ac, t, endWithRelease, {
        skew: tremoloskew ?? (tremoloshape != null ? 0.5 : 1),
        frequency: val,
        depth: tremolodepth,
        time,
        dcoffset: 0,
        shape: tremoloshape,
        phaseoffset: tremolophase,
        min: 0,
        max: 1,
        curve: 1.5,
      });
      lfo.connect(amGain.gain);
      chain.push(amGain);
    }
  }

  const chainSum = gainNode(1);
  chain.push(chainSum);
  if (busGain !== undefined) chainSum.connect(busGain);

  // last gain
  const postGain = new GainNode(ac, { gain: postgain });
  chain.push(postGain);

  // delay
  if (delay > 0 && delaytime > 0 && delayfeedback > 0) {
    orbitBus.getDelay(delaytime, delayfeedback, t);
    orbitBus.sendDelay(postGain, delay);
  }
  // reverb
  if (room > 0) {
    let roomIR;
    if (ir !== undefined) {
      let url;
      let sample = getSound(ir);
      if (Array.isArray(sample)) {
        url = sample.data.samples[i % sample.data.samples.length];
      } else if (typeof sample === 'object') {
        url = Object.values(sample.data.samples).flat()[i % Object.values(sample.data.samples).length];
      }
      roomIR = await loadBuffer(url, ac, ir, 0);
    }
    orbitBus.getReverb(roomsize, roomfade, roomlp, roomdim, roomIR, irspeed, irbegin);
    orbitBus.sendReverb(postGain, room);
  }

  if (djf != null) orbitBus.getDjf(djf, t);

  // analyser
  if (analyze) {
    const analyserNode = getAnalyserById(analyze, 2 ** (fft + 5));
    const analyserSend = effectSend(postGain, analyserNode, 1);
    audioNodes.push(analyserSend);
  }
  if (dry != null) {
    dry = applyGainCurve(dry);
    const dryGain = new GainNode(ac, { gain: dry });
    chain.push(dryGain);
    orbitBus.connectToOutput(dryGain);
  } else {
    orbitBus.connectToOutput(postGain);
  }

  // connect chain elements together
  chain.slice(1).reduce((last, current) => last.connect(current), chain[0]);
  audioNodes = audioNodes.concat(chain);
};
