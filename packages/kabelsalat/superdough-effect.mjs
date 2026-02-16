import { getWorklet, getFrequencyFromValue } from '@strudel/webaudio';
import { ensureKabelsalat, compileKabel } from './helpers.mjs';
import { getKabelsalatBundle } from './backend.mjs';

let lastAudioContext = null;
export const kabelsalatEffect = {
  name: 'kabelsalat',
  priority: 1,
  canHandle: ({ fx }) => fx.workletSrc !== undefined && fx.workletBackend === 'kabelsalat',
  handle: async (context) => {
    const { ac, fx, value, chainID, hapStart, hapEnd, audioStop } = context;

    // start preparing the static code bundle
    // we only need to send it when the AudioContext
    // changes (there is a cache, but it needs to be
    // filled for each AudioWorkletGlobalScope)
    let bundleDeferred = Promise.resolve();
    if (ac !== lastAudioContext) {
      lastAudioContext = ac;
      bundleDeferred = getKabelsalatBundle();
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
      begin: hapStart,
      end: audioStop,
      bundleSig,
      bundleSrc,
      payload: {
        src,
        schema: { ugens, registers },
        gateEnd: hapEnd,
      },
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
