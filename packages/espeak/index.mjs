import {
  registerWorklet,
  getAudioContext,
  getWorklet,
  onceEnded,
  releaseAudioNode,
  gainNode,
  getFrequencyFromValue,
  registerDynamicSoundBank,
  valueToMidi,
} from '@strudel/webaudio';
import { getCps, logger } from '@strudel/core';

import workletsUrl from './espeakng/streaming_worklet_processor.mjs?audioworklet';
registerWorklet(workletsUrl);

import { eSpeakNG } from './espeakng/js/espeakng.mjs';

let voices;
let deferredEspeak;
export const getEspeak = async (voiceIdentifier = 'gmw/en-US', sampleRate = 48000, pitch = 50, rate = 175) => {
  if (!deferredEspeak) {
    deferredEspeak = new Promise((resolve, reject) => {
      logger('[espeak] start initializing espeak ...');
      const espeak = new eSpeakNG(() => {
        if (!voices) {
          espeak.list_voices((res) => (voices = res));
        }
        espeak.set_systemSampleRate(sampleRate);
        espeak.set_voice(voiceIdentifier);
        espeak.set_pitch(pitch);
        espeak.set_rate(rate);
        logger('[espeak] espeak initialized !');
        resolve(espeak);
      });
    });
  }
  return deferredEspeak;
};

// preload at startup time
getEspeak();

let espeak;
const espeakBufferCache = new Map();
const getEspeakBuffer = async (ac, voiceIdentifier, pitch, rate, utterance) => {
  espeak ??= await getEspeak();
  const key = `voiceID:${voiceIdentifier}-sampleRate:${ac.sampleRate}-pitch:${pitch}-rate:${rate}-utter:${utterance}`;
  console.log(key);
  if (espeakBufferCache.has(key)) return espeakBufferCache.get(key);
  const dBuffer = new Promise((resolve, reject) => {
    espeak.set_systemSampleRate(ac.sampleRate);
    // `pitch` in espeak in only a relative measure (not a midi note) but note can be used as a relative hint
    espeak.set_pitch(pitch);
    espeak.set_rate(rate);
    espeak.set_voice(voiceIdentifier || 'gmw/en-US');

    const chunks = [];
    espeak.synthesize(utterance, (samples, events) => {
      let isEnd = false;
      if (events) {
        events.forEach((event) => {
          switch (event.type) {
            case 'end':
              isEnd = true;
              break;
          }
        });
      }
      chunks.push(new Float32Array(samples));
      if (isEnd) {
        const buffer = ac.createBuffer(
          1,
          chunks.reduce((memo, cur) => memo + cur.length, 0),
          ac.sampleRate,
        );
        chunks.reduce((memo, cur) => {
          buffer.copyToChannel(cur, 0, memo);
          //buffer.copyToChannel(cur, 1, memo);
          return memo + cur.length;
        }, 0);
        resolve(buffer);
      }
    });
  });
  espeakBufferCache.set(key, dBuffer);
  return dBuffer;
};

// https://github.com/espeak-ng/espeak-ng/blob/master/docs/languages.md
//
function getVoiceIdentifier(soundName) {
  const defaultVoiceId = 'gmw/en-us';
  const espeakSuffix = soundName.split('_')[0].replace('espeak-', '').replace('espeak', '') || defaultVoiceId;
  let [lang, variant] = espeakSuffix.split('+');
  if (!lang.includes('/')) {
    const voiceObj = voices?.find((v) => v.languages.some((l) => l.name == lang.toLowerCase()));
    lang = voiceObj?.identifier || 'gmw/en-us';
  }
  const voiceId = lang + (variant ? `+${variant}` : '');
  return `${voiceId}`;
}

//export let vocoderEffect = null;
//let espeak;
export const onTriggerEspeak = async (t, value, onended) => {
  const utterance = value.s.split('_')[1];
  const midi = valueToMidi(value, 36);
  const freq = Math.floor(getFrequencyFromValue(value));
  const { s, speed = 1.0, wpm } = value;

  // estimate the word per minute rate
  // we want the utterance (N words) to fit in a cycle & modulate it by  speed factor
  const rate = speed * (wpm ? wpm : getCps() * 4 * 60 * utterance.split(' ').length);
  const ac = getAudioContext();

  const buffer = await getEspeakBuffer(ac, getVoiceIdentifier(s), freq, rate, utterance);

  const node = ac.createBufferSource();
  node.buffer = buffer;

  node.start(t);
  onceEnded(node, () => {
    releaseAudioNode(node);
    onended();
  });

  return { node };
};

registerDynamicSoundBank('espeak', onTriggerEspeak);

// this function is not used yet
// it can be used to stream utterances into a worklet streamer
// usable only over https or in local mode
let w;
export async function sayit(utterance, rate = 175, voiceIdentifier = 'gmw/en-US') {
  // simple test ; create a worklet to stream the samples
  const ac = getAudioContext();
  espeak ??= await getEspeak();
  w = getWorklet(ac, 'streaming-worklet-processor', {}, { outputChannelCount: [2] });
  w.connect(ac.destination);
  espeak.set_rate(rate);
  espeak.set_voice(voiceIdentifier);
  espeak.synthesize(utterance, (samples, events) => {
    let isEnd = false;
    if (events) {
      events.forEach((event) => {
        switch (event.type) {
          case 'end':
            isEnd = true;
            break;
        }
      });
    }
    const sampleArray = new Float32Array(samples);
    processSamples(sampleArray, isEnd);
  });
}

let currentBufferIndex_ = 0;
let currentBuffer_ = null;
function processSamples(samples, isEnd) {
  var i = 0;
  var len = samples.length;
  const bufferLen_ = 128;
  var didSendBuffers = false;
  while (i < len) {
    var chunkLen = Math.min(bufferLen_ - currentBufferIndex_, len - i);
    if (!currentBuffer_) {
      currentBuffer_ = new Float32Array(bufferLen_);
    }
    currentBuffer_.set(samples.subarray(i, i + chunkLen), currentBufferIndex_);
    i += chunkLen;
    currentBufferIndex_ += chunkLen;
    if (currentBufferIndex_ == bufferLen_) {
      w.port.postMessage({
        command: 'addBuffer',
        buffer: currentBuffer_,
      });
      didSendBuffers = true;

      currentBufferIndex_ = 0;
      currentBuffer_ = null;
    }
  }

  // Push final buffer, not complete.
  if (isEnd && currentBufferIndex_ > 0) {
    w.port.postMessage({
      command: 'addBuffer',
      buffer: currentBuffer_,
    });
    didSendBuffers = true;
    currentBufferIndex_ = 0;
    currentBuffer_ = null;
  }
}
