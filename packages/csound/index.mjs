/**
 * Description of csound integration
 * v1: csound integrated at the pattern level (sound is not part of the effect chain)
 *     all hap sounds are mixed by a single instance of csound directly connected
 *     to AudioContext destination
 * v2: csound integrated as a sound in the chain
 *     this cannot work with a single csound instance mixing the different hap sounds
 *     because we need isolation of the hap chains
 *     a pool of csound instances is created on the fly to match with the number of
 *     csound instances needed
 */

import { getFrequency, logger, register } from '@strudel/core';
import {
  getAudioContext,
  getFrequencyFromValue,
  registerSound,
  webAudioTimeout,
  gainNode,
  getADSRValues,
  getParamADSR,
  onceEnded,
  releaseAudioNode,
} from '@strudel/webaudio';
import csd from './project.csd?raw';
// import livecodeOrc from './livecode.orc?raw';
import presetsOrc from './presets.orc?raw';

// these variables are used for the management of the JIT created instance
// used in pattern based triggering
// `csound`, `csoundm`
let _csoundLoader, _csound;
let CsoundLoader;

const csoundInstances = [];
const csoundPool = [];
let csoundLock = false;

const codeCache = {};
// initializes csound + can be used to reevaluate given instrument code
export async function loadCSound(code = '') {
  //await init_csound();
  if (code) {
    code = `${code}`;
    //     ^       ^
    // wrapping in backticks makes sure it works when calling as templated function

    codeCache[code] = true;
    registerCsoundFromCode(code);
    await propagateCodeRegistration();
    //await _csound?.evalCode(code);
  }
}
export const loadcsound = loadCSound;

export const csound = register('csound', (instrument, pat) => {
  instrument = instrument || 'triangle';
  init_csound(); // not async to support csound inside other patterns + to be able to call pattern methods after it
  // TODO: find a alternative way to wait for csound to load (to wait with first time playback)
  return pat.onTrigger((hap, currentTime, cps, targetTime) => {
    if (!_csound) {
      logger('[csound] not loaded yet', 'warning');
      return;
    }
    hap.ensureObjectValue();
    let { gain = 0.8 } = hap.value;
    gain *= 0.2;

    const freq = Math.round(getFrequency(hap));
    const controls = Object.entries({ ...hap.value, freq })
      .flat()
      .join('/');
    // TODO: find out how to send a precise ctx based time
    // http://www.csounds.com/manual/html/i.html
    const timeOffset = targetTime - currentTime; // latency ?
    //const timeOffset = time_deprecate - getAudioContext().currentTime
    const params = [
      `"${instrument}"`, // p1: instrument name
      timeOffset, // p2: starting time in arbitrary unit called beats
      (hap.duration + 0) / cps, // p3: duration in beats
      // instrument specific params:
      freq, //.toFixed(precision), // p4: frequency
      gain, // p5: gain
      `"${controls}"`, // p6 controls as string (like superdirt osc message)
    ];
    const msg = `i ${params.join(' ')}`;
    _csound.inputMessage(msg);
  });
});

function eventLogger(type, args) {
  const [msg] = args;
  if (
    type === 'message' &&
    (['[commit: HEAD]'].includes(msg) ||
      msg.startsWith('--Csound version') ||
      msg.startsWith('[commit:') ||
      msg.startsWith('using libsndfile') ||
      msg.startsWith(' unknown rtaudio module:') ||
      msg.startsWith('sr =') ||
      msg.startsWith('0dBFS') ||
      msg.startsWith('audio buffered') ||
      msg.startsWith('writing') ||
      msg.startsWith('SECTION 1:'))
  ) {
    // ignore
    return;
  }
  let logType = 'info';
  if (msg.startsWith('error:')) {
    logType = 'error';
  }
  logger(`[csound] ${msg || ''}`, logType);
}

// init the `Csound` factory from `@csound/browser`
let Csound;
async function loadCsound() {
  const module = await import('@csound/browser');
  Csound = module['Csound'];
  return Csound;
}
async function init() {
  CsoundLoader = CsoundLoader || loadCsound();
  return CsoundLoader;
}

// init the `_csound` reserved instance for pattern
// based triggers `csound` and `csoundm`
async function load_csound() {
  if (window.__csound__) {
    // Allows using some other csound instance.
    // In that case, the external Csound is responsible
    // for compiling an orchestra and starting to perform.
    logger('[load] Using external Csound', 'warning');
    _csound = window.__csound__;
    return _csound;
  } else {
    await init();
    const ac = getAudioContext();
    // note: _csound will never be released to the pool
    // because of its non-standard setup (its worklet is
    // connected to ac.destination)
    _csound = await getCsoundFromPool(ac);
    const worklet = await _csound.getNode();
    worklet.connect(ac.destination);
    return _csound;
  }
}
async function init_csound() {
  _csoundLoader = _csoundLoader || load_csound();
  return _csoundLoader;
}

async function createCsoundInstance(ac) {
  Csound ??= await loadCsound();
  let csound;
  try {
    // we choose the single-threaded worklet on a single audiocontext
    // needs @csound/browser >= 7.0.0-beta23
    // cf https://github.com/csound/csound/issues/2467
    csound = await Csound({ audioContext: ac, autoConnect: false, useWorker: false, useSAB: false });
  } catch (e) {
    console.log(e);
  }

  csound.removeAllListeners('message');
  ['message'].forEach((k) => csound.on(k, (...args) => eventLogger(k, args)));
  try {
    //await csound.setOption('-v');
    await csound.setOption('-m0d'); // see -m flag https://csound.com/docs/manual/CommandFlags.html
    await csound.setOption('--sample-accurate');
    // `dac` is necessary to get output sound in @csound/browser
    await csound.setOption(`-odac`);
    await csound.compileCSD(csd, 1);
    await csound.compileOrc(presetsOrc);
    await csound.start();
  } catch (e) {
    console.log(e);
  }

  // register instruments known so far
  await registerCodeCache(csound);

  // keep track of all instance created in order
  // to sync their defined instruments
  csoundInstances.push(csound);

  return csound;
}

// get an instance from the pool
// the pool auto-grows based on dynamic needs
// force = true will always answer with an available instance
// force = false
//    will answer only if an instance is available right-away.
//    will answer null otherwise while preparing a new instance
//    ensuring only one instance can get created concurrently
async function getCsoundFromPool(ac, force = true) {
  let csound = csoundPool.pop();
  if (!csound) {
    if (force || !csoundLock) {
      force || (csoundLock = true); // create only one instance at a time
      logger(`[csound] pool starving..create new instance`);
      const dCsound = createCsoundInstance(ac).then((csound) => {
        force || (csoundLock = false);
        force || csoundPool.push(csound);
        logger(`[csound] new instance created. now playing with ${csoundInstances.length} instance(s)`);
        return csound;
      });
      force && (csound = await dCsound);
    }
  }
  return csound;
}

async function registerCodeCache(csound) {
  for await (const [url, dCode] of Object.entries(orcCache)) {
    const code = await dCode;
    await csound.compileOrc(code);
  }
  for await (const [code, _] of Object.entries(codeCache)) {
    await csound.evalCode(code);
  }
}

async function propagateCodeRegistration() {
  for await (const csound of csoundInstances) {
    await registerCodeCache(csound);
  }
}

let orcCache = {};
export async function loadOrc(url) {
  if (typeof url !== 'string') {
    throw new Error('loadOrc: expected url string');
  }
  if (url.startsWith('github:')) {
    const [_, path] = url.split('github:');
    url = `https://raw.githubusercontent.com/${path}`;
  }
  if (!orcCache[url]) {
    orcCache[url] = fetch(url)
      .then((res) => res.text())
      .then(async (code) => {
        registerCsoundFromCode(code);
        propagateCodeRegistration();
        return code;
      });
  }
  await orcCache[url];
}

export function registerCsoundFromCode(code) {
  // apparently there is no way to enumerate the instrument in orc code in the current @csound/browser
  const getInstruments = (code) => [...code.matchAll(/^\s*instr\s+(\+?[a-zA-Z_][a-zA-Z0-9_]*|\d+)/gm)].map((m) => m[1]);
  getInstruments(code).forEach((instrument) => {
    registerSound(instrument, async (t, hapValue, onended) => {
      init();
      if (!Csound) {
        logger('[csound] Csound class not loaded yet', 'warning');
        return;
      }

      let [attack, decay, sustain, release] = getADSRValues(
        [hapValue.attack, hapValue.decay, hapValue.sustain, hapValue.release],
        'linear',
        [0.001, 0.05, 0.6, 0.01],
      );

      const { duration } = hapValue;

      const ac = getAudioContext();

      let csound = await getCsoundFromPool(ac, false);
      if (!csound) {
        logger('[csound] pool MISS');
        return;
      }

      const timeOffset = t - ac.currentTime;

      if (timeOffset < 0) {
        logger('[csound] too late');
        csoundPool.push(csound);
        return;
      }

      const node = await csound.getNode();

      let { gain = 0.8 } = hapValue;
      gain *= 0.2;

      const envGain = gainNode(0);
      node.connect(envGain);
      let holdEnd = t + duration;
      getParamADSR(envGain.gain, attack, decay, sustain, release, 0, 1, t, holdEnd, 'linear');
      const envEnd = holdEnd + release + 0.1;

      //console.log('superdough', hapValue);
      const freq = Math.round(getFrequencyFromValue(hapValue));
      const controls = Object.entries({ ...hapValue, freq })
        .flat()
        .join('/');
      // TODO: find out how to send a precise ctx based time
      // http://www.csounds.com/manual/html/i.html
      const params = [
        `"${instrument}"`, // p1: instrument name
        timeOffset, // p2: starting time in arbitrary unit called beats
        duration, // p3: duration in beats
        // instrument specific params:
        freq, //.toFixed(precision), // p4: frequency
        gain, // p5: gain
        `"${controls}"`, // p6 controls as string (like superdirt osc message)
      ];
      const msg = `i ${params.join(' ')}`;
      //console.log('superdough', msg);
      csound.inputMessage(msg);

      // is there a way to track the end of a specific message in csound ?
      const timeoutNode = webAudioTimeout(
        ac,
        () => {
          csoundPool.push(csound);
          onended();
        },
        t,
        envEnd,
      );

      return {
        node: envGain,
        nodes: { source: [node] },
        stop: (when) => {
          timeoutNode.stop(when);
        },
      };
    });
  });
}

/**
 * Sends notes to Csound for rendering with MIDI semantics. The hap value is
 * translated to these Csound pfields:
 *
 *  p1 -- Csound instrument either as a number (1-based, can be a fraction),
 *        or as a string name.
 *  p2 -- time in beats (usually seconds) from start of performance.
 *  p3 -- duration in beats (usually seconds).
 *  p4 -- MIDI key number (as a real number, not an integer but in [0, 127].
 *  p5 -- MIDI velocity (as a real number, not an integer but in [0, 127].
 *  p6 -- Strudel controls, as a string.
 *
 * @tags external_io
 */
export const csoundm = register('csoundm', (instrument, pat) => {
  let p1 = instrument;
  if (typeof instrument === 'string') {
    p1 = `"${instrument}"`;
  }
  init_csound(); // not async to support csound inside other patterns + to be able to call pattern methods after it
  return pat.onTrigger((hap, currentTime, _cps, targetTime) => {
    if (!_csound) {
      logger('[csound] not loaded yet', 'warning');
      return;
    }
    if (typeof hap.value !== 'object') {
      throw new Error('csound only support objects as hap values');
    }
    // Time in seconds counting from now.
    const p2 = targetTime - currentTime;
    const p3 = hap.duration.valueOf() + 0;
    const frequency = getFrequency(hap);
    let { gain = 1, velocity = 0.9 } = hap.value;
    velocity = gain * velocity;
    // Translate frequency to MIDI key number _without_ rounding.
    const C4 = 261.62558;
    let octave = Math.log(frequency / C4) / Math.log(2.0) + 8.0;
    const p4 = octave * 12.0 - 36.0;
    // We prefer floating point precision, but over the MIDI range [0, 127].
    const p5 = 127 * velocity;
    // The Strudel controls as a string.
    const p6 = Object.entries({ ...hap.value, frequency })
      .flat()
      .join('/');
    const i_statement = `i ${p1} ${p2} ${p3} ${p4} ${p5} "${p6}"`;
    console.log('[csoundm]:', i_statement);
    _csound.inputMessage(i_statement);
  });
});
