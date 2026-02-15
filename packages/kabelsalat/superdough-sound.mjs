import { ensureKabelsalat } from './helpers.mjs';
import {
  getWorklet,
  getADSRValues,
  webAudioTimeout,
  releaseAudioNode,
  onceEnded,
  audioConnect,
  getAudioContext,
  gainNode,
  getParamADSR,
} from '@strudel/webaudio';
import { kabelsalatEffect } from './superdough-effect.mjs';

export const kabelsalatSound = (name, ksSrc) => {
  return async (hapStart, value, onended) => {
    const ac = getAudioContext();
    let { duration } = value;

    const [attack, decay, sustain, release] = getADSRValues([value.attack, value.decay, value.sustain, value.release]);
    const hapEnd = hapStart + duration;
    const audioStart = hapStart;
    const audioStop = hapEnd + release + 0.01;
    const edges = [];
    const cleanup = [];

    // we use the kabelsalat superdough Effect with a custom context
    const fx = { workletBackend: 'kabelsalat', workletSrc: ksSrc, workletInputs: [] };
    const kabelEffect = await kabelsalatEffect.handle({ ac, fx, value, hapStart, hapEnd, audioStop });
    edges.push(...kabelEffect.edges);
    cleanup.push(...kabelEffect.cleanup);

    const kabelTail = kabelEffect.tails[0];
    const envGain = gainNode(1);
    edges.push(audioConnect(kabelTail, envGain));

    getParamADSR(envGain.gain, attack, decay, sustain, release, 0, 1, hapStart, hapEnd, 'linear');

    let timeoutNode = webAudioTimeout(ac, onended, audioStart, audioStop);
    cleanup.push(timeoutNode);

    return {
      node: envGain,
      nodes: { source: [kabelTail] },
      edges,
      cleanup,
      stop: (time) => {
        timeoutNode.stop(time);
      },
    };
  };
};
