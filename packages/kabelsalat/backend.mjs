// this file contains the kabelsalat backend as expected by
// the `generic-processor` API

const initialize = function (payload) {
  let {
    src,
    schema: { ugens, registers },
    gateEnd,
  } = payload;

  const channels = 16;
  this.outputs = new Array(channels).fill(0);
  this.sources = new Array(channels).fill(0);
  this.gateEnd = gateEnd;
  this.gateEnded = false;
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

const process = function (inputs, outputs) {
  const input = inputs[0]?.[0];
  const blockSize = 128;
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

export const getKabelsalatBundle = async () => {
  // the `?audioworklet` suffix will bundle ugens.js as a standalone, resolved, js module
  // in a dataUrl. cf packages/vite-plugin-bundle-audioworklet
  const ugensDataUrl = (await import('@kabelsalat/lib/src/ugens.js?audioworklet')).default;

  // This function body will be executed in the `generic-processor` worklet context to
  // build the backend bundle
  return `
  ${atob(ugensDataUrl.split(',')[1])}
  return {
    UGENS: new Map(Object.entries(_)),
    initialize: ${initialize.toString()},
    process: ${process.toString()},
    release: ${release.toString()},
  }
  `;
};
