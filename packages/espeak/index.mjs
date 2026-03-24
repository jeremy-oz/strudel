import {
  registerWorklet,
  getAudioContext,
  getWorklet,
  onceEnded,
  releaseAudioNode,
  gainNode,
  getFrequencyFromValue,
  registerVirtualSoundBank,
  valueToMidi,
  onTriggerBufferSource,
  reverseBuffer,
} from '@strudel/webaudio';
import { getCps, logger, registerControl } from '@strudel/core';

import workletsUrl from './espeakng/streaming_worklet_processor.mjs?audioworklet';
registerWorklet(workletsUrl);

const dictModules = import.meta.glob('./espeakng/data/*_dict.bin', {
  eager: true,
  as: 'url',
});

/**
 * word-per-minute rate of espeak synthetizer.
 * by default (when wpm is not set) espeak will
 * try to synthesize the utterance so that it
 * will fit in one cycle.
 *
 * @name wpm
 * @tags espeak
 * @param {number | Pattern} wpm in range [80,450]
 * @example
 * wpm("<80 100 200 300 400 450>")
 *  .s('my very long string').bank('espeak')
 *
 */
export const { wpm } = registerControl('wpm');

/**
 * language used by the espeak synthetizer.
 * It is advised to be specific and use an
 * official Espeak-NG identifier as listed on
 * https://github.com/espeak-ng/espeak-ng/blob/master/docs/languages.md
 * in the format Family.Identifier
 *
 * You can also use BCP47 identifier like
 * 'en' or 'en-US' in which case espeak will
 * do its best to find an appropriate implementation
 * but the mapping is not very good
 *
 * @name i18n
 * @tags espeak
 * @param {string | Pattern} language identifier
 * @example
 * i18n("<gmw.en-us roa.fr gmw.de>")
 *   .s("<Hello Bonjour Gutentag>")
 *   .bank("espeak").wpm(120)
 */
export const { i18n } = registerControl('i18n');

/**
 * voice/variant that can be applied on the espeak
 * synthetizer to give a particular timbre to the
 * voice
 * The list of voices/variants can be seen on
 * https://github.com/espeak-ng/espeak-ng/tree/master/espeak-ng-data/voices/!v
 *
 * @name voice
 * @tags espeak
 * @param { string | Pattern } voice/variant name
 * @example
 * setCpm(120)
 * note("<b1 a1 <b3 d3>>")
 * .voice("<Demonic Gene <Denis robert>>")
 * .s("<Welcome to <Strudel Music>>")
 * .bank("espeak")
 * .wpm("150").gain(2)
 */
export const { voice } = registerControl('voice');

import { eSpeakNG } from './espeakng/js/espeakng.mjs';

let voices;
let deferredEspeak;
export const getEspeak = async () => {
  if (!deferredEspeak) {
    deferredEspeak = new Promise((resolve, reject) => {
      logger('[espeak] start initializing espeak ...');
      const espeak = new eSpeakNG(() => {
        espeak.list_voices((res) => {
          voices = res;
          logger('[espeak] espeak initialized !');
          resolve(espeak);
        });
      });
    });
  }
  return deferredEspeak;
};

// load espeak during initialization
getEspeak();

// Lazy-loading of dictionary files to avoid a 8MB data bundle for 100+ languages
const espeakFileCache = new Map();
export const espeakLoadFile = async (url, file, cacheable = false) => {
  if (cacheable && espeakFileCache.has(file)) return espeakFileCache.get(file);
  const espeak = await getEspeak();
  const dLoadFile = new Promise((resolve, reject) => {
    espeak.load_file(url, file, resolve);
  });
  if (cacheable) espeakFileCache.set(file, dLoadFile);
  return dLoadFile;
};
const prepareDict = async (voiceIdentifier) => {
  const [id, variant] = voiceIdentifier.split('+');
  const [family, bcp47] = id.includes('/') ? id.split('/') : [null, id];
  const [lang] = bcp47.split('-');
  const needsEn = [
    'am',
    'ar',
    'as',
    'ba',
    'be',
    'bg',
    'bn',
    'bpy',
    'cmn',
    'el',
    'fa',
    'ga',
    'gu',
    'ja',
    'he',
    'hi',
    'hy',
    'hyw',
    'ka',
    'kn',
    'ko',
    'kok',
    'kk',
    'ky',
    'mi',
    'ml',
    'mr',
    'my',
    'ne',
    'nog',
    'or',
    'pa',
    'piqd',
    'quc',
    'ru',
    'sd',
    'shn',
    'si',
    'ta',
    'te',
    'th',
    'tt',
    'uk',
    'ur',
    'vi',
    'yue',
  ];
  const tr = { cu: ['en'], hyw: ['hy'], ltg: ['lv'], nb: ['no'] }; // unusual dict dependencies
  const dicts = tr[lang] || [lang];
  if (needsEn.includes(dicts[0])) dicts.unshift('en');
  const dDicts = dicts.reduce((memo, lang) => {
    const file = `/usr/share/espeak-ng-data/${lang}_dict`;
    if (espeakFileCache.has(file)) return espeakFileCache.get(file);
    const url = dictModules[`./espeakng/data/${lang}_dict.bin`];
    return memo.then(() => espeakLoadFile(url, file, true));
  }, Promise.resolve(1));
  return dDicts;
};

// the espeak isolation needs to be clarified
// for now, only synthetize one utterance at a time
let espeakLock = false;
const espeakBufferCache = new Map();
const getEspeakBuffer = async (ac, value, f0, pitch, rate, utterance) => {
  const espeak = await getEspeak();
  const voiceIdentifier = getVoiceIdentifier(value);
  const key = `voiceID:${voiceIdentifier}-sampleRate:${ac.sampleRate}-f0:${f0}-pitch:${pitch}-rate:${rate}-utter:${utterance}`;
  //console.log(key);
  if (espeakBufferCache.has(key)) return espeakBufferCache.get(key);
  if (espeakLock) return;
  espeakLock = true;

  // load necessary dictionary if not yet loaded
  await prepareDict(voiceIdentifier);

  const dBuffer = new Promise((resolve, reject) => {
    espeak.set_systemSampleRate(ac.sampleRate);
    // `pitch` in espeak in only a relative measure (not a midi note) but note can be used as a relative hint
    espeak.set_f0(f0);
    //espeak.set_pitch(pitch);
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
        espeakLock = false;
      }
    });
  });
  espeakBufferCache.set(key, dBuffer);
  return dBuffer;
};

// https://github.com/espeak-ng/espeak-ng/blob/master/docs/languages.md
//
function getVoiceIdentifier(value) {
  const defaultVoiceId = 'gmw/en-us';
  let { i18n = defaultVoiceId, voice = '' } = value;
  i18n = i18n.replace('.', '/');
  // https://github.com/espeak-ng/espeak-ng/tree/master/espeak-ng-data/lang
  if (!i18n.includes('/') && !['eu', 'qu', 'ko'].includes(i18n)) {
    const voiceObj = voices?.find((v) => v.languages.some((l) => l.name == i18n.toLowerCase()));
    i18n = voiceObj?.identifier || defaultVoiceId;
  }
  const voiceId = i18n + (voice ? `+${voice}` : '');
  return `${voiceId}`;
}

//export let vocoderEffect = null;
//let espeak;
export const onTriggerEspeak = async (t, value, onended) => {
  const { s, speed = 1.0, wpm, bank } = value;
  const midi = valueToMidi(value, 36);
  const freq = bank.endsWith('.f0') ? Math.floor(getFrequencyFromValue(value)) : 0;

  let utterance = value.s.split('_').slice(1).join('_');
  // estimate the word per minute rate
  // we want the utterance (N words) to fit in a cycle & modulate it by  speed factor
  const rate = wpm ? wpm : getCps() * 60 * utterance.split(' ').length;
  const ac = getAudioContext();

  // sending negative freq forces constant f0
  let buffer = await getEspeakBuffer(ac, value, freq, midi, rate, utterance);

  if (!buffer) {
    logger(`[espeak] utterance <${utterance}> could not be synthetized (espeak locked)`);
    return;
  }

  if (speed < 0) {
    buffer = reverseBuffer(buffer);
  }

  const bufferSource = ac.createBufferSource();
  bufferSource.buffer = buffer;
  bufferSource.playbackRate.value = Math.abs(speed);

  return onTriggerBufferSource(t, value, onended, bufferSource, buffer.duration, 0);
};

registerVirtualSoundBank('espeak', onTriggerEspeak);

export const getEspeakIPA = async (utterance, i18n) => {
  const espeak = await getEspeak();
  const voiceId = getVoiceIdentifier({ i18n });
  await prepareDict(voiceId);
  espeak.set_voice(voiceId);
  return new Promise((resolve, reject) => {
    espeak.synthesize_ipa(utterance, (res) => {
      if (res.code == 0) return resolve(res.ipa.trim());
      reject(new Error(`espeak.synthesize_ipa error code ${res.code}`));
    });
  });
};

// this function is not used yet
// it can be used to stream utterances into a worklet streamer
// usable only over https or in local mode
let w;
export async function sayit(utterance, rate = 175, i18n = 'gmw/en-US') {
  // simple test ; create a worklet to stream the samples
  const espeak = await getEspeak();
  const voiceIdentifier = getVoiceIdentifier({ i18n });
  await prepareDict(voiceIdentifier);
  const ac = getAudioContext();
  w = getWorklet(ac, 'streaming-worklet-processor', {}, { outputChannelCount: [2] });
  w.connect(ac.destination);
  espeak.set_systemSampleRate(ac.sampleRate);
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
