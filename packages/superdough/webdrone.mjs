import { createFilter, gainNode, getCompressor, getDistortion, getLfo } from './index.mjs';
import { getAudioContext, getWorklet } from './index.mjs';
import { getDefaultValue } from './index.mjs';
import { getFilterType } from './index.mjs';
import { midiToFreq } from './util.mjs';
import * as sd from './index.mjs';

let audioBusses = {};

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

export const webdroneAudio = (
  ac,
  value,
  sourceNode,
  soundHandle,
  chain,
  audioNodes,
  endWithRelease,
  t,
  hapDuration,
  cps = 0.5,
  cycle = 0.5,
) => {
  if (value.nfreqmod !== undefined) {
    processModulation('nfreqmod', soundHandle.frequency, t, value, audioNodes);
  }

  let busGain;
  if (value.abus !== undefined) {
    busGain = gainNode(value.abusgain);
    audioNodes.push(busGain);
    const b = parseInt(value.abus);
    if (audioBusses[b] === undefined) {
      audioBusses[b] = gainNode(1);
      audioNodes.push(audioBusses[b]);
    }
    busGain.connect(audioBusses[b]);
  }

  chain.push(sourceNode);
  value.stretch !== undefined && chain.push(getWorklet(ac, 'phase-vocoder-processor', { pitchFactor: value.stretch }));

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
      lpParams.drive = GetIndexedValue(value, 'drive', index, value.drive);
      lpParams.rate = GetIndexedValue(value, 'lprate', index, undefined);
      lpParams.sync = GetIndexedValue(value, 'lpsync', index, undefined);
      lpParams.depth = GetIndexedValue(value, 'lpdepth', index, undefined);
      lpParams.shape = GetIndexedValue(value, 'lpshape', index, undefined);
      lpParams.dcoffset = GetIndexedValue(value, 'lpdc', index, undefined);
      lpParams.skew = GetIndexedValue(value, 'lpskew', index, undefined);
      lpParams.type = 'lowpass';
      let lp = createFilter(ac, t, value.end, lpParams, cps);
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
      hpParams.drive = GetIndexedValue(value, 'drive', index, value.drive);
      hpParams.rate = GetIndexedValue(value, 'hprate', index, undefined);
      hpParams.sync = GetIndexedValue(value, 'hpsync', index, undefined);
      hpParams.depth = GetIndexedValue(value, 'hpdepth', index, undefined);
      hpParams.shape = GetIndexedValue(value, 'hpshape', index, undefined);
      hpParams.dcoffset = GetIndexedValue(value, 'hpdc', index, undefined);
      hpParams.skew = GetIndexedValue(value, 'hpskew', index, undefined);
      hpParams.type = 'highpass';
      let hp = createFilter(ac, t, value.end, hpParams, cps);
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
      bpParams.drive = GetIndexedValue(value, 'drive', index, value.drive);
      bpParams.rate = GetIndexedValue(value, 'bprate', index, undefined);
      bpParams.sync = GetIndexedValue(value, 'bpsync', index, undefined);
      bpParams.depth = GetIndexedValue(value, 'bpdepth', index, undefined);
      bpParams.shape = GetIndexedValue(value, 'bpshape', index, undefined);
      bpParams.dcoffset = GetIndexedValue(value, 'bpdc', index, undefined);
      bpParams.skew = GetIndexedValue(value, 'bpskew', index, undefined);
      bpParams.type = 'bandpass';
      let bp = createFilter(ac, t, value.end, bpParams, cps);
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
};
