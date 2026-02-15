import { getWorklet, getFrequencyFromValue } from '@strudel/webaudio';
import { ensureKabelsalat, compileKabel } from './helpers.mjs';

let lastAudioContext = null;
export const kabelsalatEffect = {
  name: 'kabelsalat',
  priority: 1,
  canHandle: ({ fx }) => fx.workletSrc !== undefined && fx.workletBackend === 'kabelsalat',
  handle: async (context) => {
    const { ac, fx, value, chainID, hapStart, hapEnd, audioStop } = context;

    // start preparing the static code bundle
    // we need to send it only when the AudioContext
    // changes (there is a cache, but it needs to be
    // filled for each AudioWorkletGlobalScope
    let bundleDeferred = Promise.resolve();
    if (ac !== lastAudioContext) {
      lastAudioContext = ac;
      bundleDeferred = prepareBundle();
    }
    ensureKabelsalat();
    const workletNode = getWorklet(ac, 'generic-processor', {}, { outputChannelCount: [2] });
    const workletSrc = fx.workletSrc
      .replace(/\bpat\[(\d+)\]/g, (_, i) => fx.workletInputs[i])
      .replaceAll('sFreq', getFrequencyFromValue(value))
      .replaceAll('sGate', `cc('strudel-gate-${chainID}')`);
    const { src, ugens, registers } = await compileKabel(workletSrc);
    const bundleSrc = await bundleDeferred;
    const bundleSig = 'kabelsalat';
    workletNode.port.postMessage({
      bundleSig,
      bundleSrc,
      src,
      schema: { ugens, registers },
      begin: hapStart,
      gateEnd: hapEnd,
      end: audioStop,
    });
    return {
      heads: [workletNode],
      tails: [workletNode],
      modinputs: { kabelsalat: [workletNode] },
      edges: [],
      cleanup: [workletNode],
    };
  },
};

// BUNDLE CODE
// this function will be serialized and sent to the worklet
// to be used during the initialization phaze
const initialize = function (payload) {
  let {
    src,
    schema: { ugens, registers },
    begin,
    gateEnd,
    end,
  } = payload;

  const channels = 16;
  this.outputs = new Array(channels).fill(0);
  this.sources = new Array(channels).fill(0);
  this.begin = begin;
  this.gateEnd = gateEnd;
  this.gateEnded = false;
  this.end = end;
  this.registers = new Array(registers).fill(0);
  this.src = `o.fill(0); // reset outputs\n${src}`;
  this.nodes = [];

  for (let i = 0; i < ugens.length; i++) {
    const ugen = ugens[i];
    const nodeClass = this.bundle.UGENS.get(ugen.type);
    const node = new nodeClass(i, ugen, sampleRate);
    if (node.type === 'cc' && ugen.inputs?.[0]?.includes('strudel-gate')) {
      node.setValue(1);
      this.gateNode = node;
    }
    this.nodes[i] = node;
  }
  this.genSample = new Function(
    'time',
    'nodes',
    'input',
    'r', // registers
    'o', // outputs
    's', // sources
    this.src,
  );

  this.playPos = 0;
};
const process = function (audioctx, inputs, outputs) {
  const { currentTime, sampleRate, blockSize } = audioctx;
  const input = inputs[0]?.[0];
  if (!this.gateEnded && currentTime > this.gateEnd) {
    this.gateNode?.setValue(0);
    this.gateEnded = true;
  }
  const output = outputs[0];
  const outL = output[0];
  const outR = output[1];
  for (let n = 0; n < blockSize; n++) {
    this.genSample(this.playPos, this.nodes, input ? input[n] : 0, this.registers, this.outputs, this.sources);
    const left = this.outputs[0];
    const right = this.outputs[1];
    // Spread to stereo if possible; else mixdown to mono
    if (outR) {
      outL[n] = left;
      outR[n] = right;
    } else {
      outL[n] = 0.5 * (left + right);
    }
    this.playPos += 1 / sampleRate;
  }
  return true;
};

const release = function () {
  this.begin = null;
  this.end = null;
  this.gateEnd = null;
  this.gateEnded = null;
  this.outputs = null;
  this.sources = null;
  this.registers = null;
  this.src = null;
  this.nodes = null;
  this.bundle = null;
  this.genSample = null;
  this.playPos = null;
};

function isClass(variable) {
  return typeof variable === 'function' && variable.toString().startsWith('class ');
}
function isFunction(variable) {
  return typeof variable === 'function';
}

const serializeModule = (module, accept) => {
  const srcs = [];
  const names = [];
  const exports = [];
  const priorityKeys = ['AudioNode', 'MidiIn'];
  Object.entries(module)
    .sort(([keyA], [keyB]) => {
      const indexA = priorityKeys.indexOf(keyA);
      const indexB = priorityKeys.indexOf(keyB);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return (keyA > keyB) - (keyA < keyB);
    })
    .forEach(([k, v]) => {
      if (accept && !accept.includes(k)) return;
      srcs.push(`const ${v.name ?? k} = ${v.toString()};`);
      !v.name || k === v.name ? names.push(`${k}`) : names.push(`${k}:${v.name}`);
      exports.push(`${k}`);
      // some classes are not ES6 classes. more methods to capture
      if (isFunction(v) && !isClass(v) && v.prototype) {
        const methods = Object.getOwnPropertyNames(v.prototype).filter((m) => m !== 'constructor');
        methods.forEach((m) => {
          srcs.push(`${k}.prototype.${m} = ${v.prototype[m].toString()};`);
        });
      }
    });
  return { srcs, names, exports };
};

const prepareBundle = async () => {
  const srcs = [];
  const names = [];
  let newSrcs, newNames;
  const mod1 = await import('@kabelsalat/lib/src/utils.js');
  const utils = serializeModule(mod1);

  const mod2 = await import('@kabelsalat/lib/src/synth.js');
  const synth = serializeModule(mod2);

  const mod3 = await import('@kabelsalat/lib/src/ugens.js');
  const ugens = serializeModule(mod3);

  const exportProperties = (module, propFilter, deps) => {
    return `const {${module.exports.filter(propFilter ?? (() => true)).join(',')}} = (function(){${deps?.map(([m, p, d]) => exportProperties(m, p, d)).join(';\n') ?? ''}${module.srcs.join('')}return {${module.names.join(',')}}}());`;
  };

  /*
  const src2 = `
  ${exportProperties(ugens, null, [
    [synth, (prop) => !['lerp'].includes(prop), [[utils, (p) => p === 'assert']]],
    [utils, (prop) => ['assert', 'invLerp', 'lerp', 'polyBlep', 'isPosInt'].indexOf(prop)],
  ])}
  return {${ugens.exports.join(',')}}
  `;*/

  const src = `
  ${exportProperties(ugens, null, [
    [synth, (prop) => !['lerp'].includes(prop), [[utils, (p) => p === 'assert']]],
    [utils, (prop) => ['assert', 'invLerp', 'lerp', 'polyBlep', 'isPosInt'].indexOf(prop)],
  ])}
  return {
    UGENS: new Map(Object.entries({${ugens.exports.join(',')}})),
    initialize: ${initialize.toString()},
    process: ${process.toString()},
    release: ${release.toString()},
  }
  `;

  return src;
};
