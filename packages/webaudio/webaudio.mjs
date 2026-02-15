/*
webaudio.mjs - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/webaudio/webaudio.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import * as strudel from '@strudel/core';
import {
  superdough,
  getAudioContext,
  setLogger,
  doughTrigger,
  registerWorklet,
  setAudioContext,
  initAudio,
  setSuperdoughAudioController,
  resetGlobalEffects,
  errorLogger,
} from 'superdough';
import './supradough.mjs';
import { workletUrl } from 'supradough';
import { SuperdoughAudioController } from 'superdough/superdoughoutput.mjs';
registerWorklet(workletUrl);

const { Pattern, logger, repl, pure, curry, reify } = strudel;

setLogger(logger);

const hap2value = (hap) => {
  hap.ensureObjectValue();
  return hap.value;
};

// uses more precise, absolute t if available, see https://github.com/tidalcycles/strudel/pull/1004
// TODO: refactor output callbacks to eliminate deadline
export const webaudioOutput = (hap, _deadline, hapDuration, cps, t) => {
  return superdough(hap2value(hap), t, hapDuration, cps, hap.whole?.begin.valueOf());
};

export async function renderPatternAudio(
  pattern,
  cps,
  begin,
  end,
  sampleRate,
  maxPolyphony,
  multiChannelOrbits,
  downloadName = undefined,
) {
  let audioContext = getAudioContext();
  await audioContext.close();
  audioContext = new OfflineAudioContext(2, ((end - begin) / cps) * sampleRate, sampleRate);
  setAudioContext(audioContext);
  setSuperdoughAudioController(new SuperdoughAudioController(audioContext));
  await initAudio({
    maxPolyphony,
    multiChannelOrbits,
  });
  logger('[webaudio] preloading');

  // Calling superdough(...) in ascending onset time order is important
  // for controls that depend on the audio graph state like `cut`
  let haps = pattern
    .queryArc(begin, end, { _cps: cps })
    .sort((a, b) => a.whole.begin.valueOf() - b.whole.begin.valueOf());
  for (const hap of haps) {
    if (hap.hasOnset()) {
      try {
        await superdough(
          hap2value(hap),
          (hap.whole.begin.valueOf() - begin) / cps,
          hap.duration / cps,
          cps,
          (hap.whole?.begin.valueOf() - begin) / cps,
        );
      } catch (err) {
        errorLogger(err, 'webaudio');
      }
    }
  }
  logger('[webaudio] start rendering');

  return audioContext
    .startRendering()
    .then((renderedBuffer) => {
      const wavBuffer = audioBufferToWav(renderedBuffer);
      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      downloadName = downloadName ? `${downloadName}.wav` : `${new Date().toISOString()}.wav`;
      a.download = `${downloadName}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    })
    .finally(async () => {
      setAudioContext(null);
      setSuperdoughAudioController(null);
      resetGlobalEffects();
    });
}

export function webaudioRepl(options = {}) {
  const audioContext = options.audioContext ?? getAudioContext();
  setAudioContext(audioContext);
  options = {
    getTime: () => audioContext.currentTime,
    defaultOutput: webaudioOutput,
    ...options,
  };
  return repl(options);
}

Pattern.prototype.dough = function () {
  return this.onTrigger(doughTrigger, 1);
};

const _asArrayPattern = (pats) => {
  const pack = (...xs) => xs;
  let acc = pure(curry(pack, null, pats.length));
  for (const p of pats) acc = acc.appLeft(p);
  return acc;
};

/**
 * Produces a [Kabelsalat](https://kabel.salat.dev/) modular sound engine.
 * This can be used as either an effect (by including `audioin()` at the beginning
 * of your kabel expression) or as a sound source (via any expression which doesn't
 * start with `audioin()`).
 *
 * Some helpers you have available to you:
 *   * Strudel mini notation works fine in K(..) via "" or ``
 *   * More complex Strudel expressions (like "0 1 2".fast(4) or irand(24)) can be
 *     written by wrapping them in `S(..)` inside your Kabel code
 *   * We expose Strudel's note frequency under `sFreq` and Strudel's gate
 *     information under `sGate`
 *   * You can use more complex multi-line expressions (like `let x = a; let y = b; x.lpf(y);`)
 *     by wrapping them inside a function in K (see example).
 *
 * @name K
 * @tags generators, superdough
 * @param {KabelsalatExpression | Function} expr Kabelsalat graph definition
 * @memberof Pattern
 * @returns Pattern
 *
 * @example
 * note("A c e".fast(4)).transpose("<0 2 4 6 8>")
 *   .scale("F:minor").transpose("12")
 *   .s("saw")
 *   .K(
 *     // audioin().mul(sGate.adsr(0.001, 0.3, 0, 0.2)) // as effect
 *     saw(saw(sFreq / "2!3 16").mul(8).add(sFreq).lag("0!3 0.1")).mul(0.3) // as source
 *     .mul(sGate.adsr(0, 0.15, 0.5, "0.1!3 1"))
 *     .lpf(sGate.adsr(0, 0.2, 0.3, 0.2).mul(1).add(0))
 *     .add(x => x.delay(S("0.3 0.2".fast(2))).mul(0.7))
 *     .add(x => x.delay("0.03 [0.08 0.01] 0.01 0.013").mul(0.77)).mul(0.7)
 *     .add(x => x.delay(.13).mul(0.7))
 *     .out()
 *   )
 *
 * @example
 * n("<0 1 <2 3 2 4>>*16")
 *   .scale("G#2:minor").sometimes(x => x.transpose("12 | 24"))
 *   .K(() => {
 *     const att = S(rand.range(0, 0.05))
 *     const dec = S(rand.range(0.05, 0.2))
 *     let f = n(sFreq);
 *     const mod = sine(f).mul("0.1 | 0.2 | 0.3")
 *       .add("[[1.5 1] | 1 | 2 | 4 | [6 4@3]]*2")
 *     saw(f.mul(mod))
 *     .mul(sGate.ad(att, dec))
 *     .add(x => x.delay(0.4).mul(0.3))
 *     .out()
 *   }).fxr(1).room(0.3)
 */
/**
 * Creates a worklet effect. Typically derived by writing K(...) in the REPL which will parse
 * Kabelsalat code.
 *
 * @name worklet
 * @param {string} backend backend that should be invoked to interpret the content of src
 * @param {string} src Source code used to build the worklet update function
 * @param {...number | ...Pattern} inputs Worklet inputs
 * @memberof Pattern
 * @returns Pattern
 * @noAutocomplete
 */
Pattern.prototype.worklet = function (backend, src, ...inputs) {
  inputs = inputs.map(reify);
  return this.outerBind((v) => {
    return _asArrayPattern(inputs).withValue((vInput) => {
      const currInputs = v.workletInputs ?? [];
      return { ...v, workletBackend: backend, workletSrc: src, workletInputs: currInputs.concat(vInput) };
    });
  });
};

export const worklet = (...args) => pure({}).worklet(...args);

function audioBufferToWav(buffer, opt) {
  opt = opt || {};

  var numChannels = buffer.numberOfChannels;
  var sampleRate = buffer.sampleRate;
  var format = opt.float32 ? 3 : 1;
  var bitDepth = format === 3 ? 32 : 16;

  var result;
  if (numChannels === 2) {
    result = interleave(buffer.getChannelData(0), buffer.getChannelData(1));
  } else {
    result = buffer.getChannelData(0);
  }

  return encodeWAV(result, format, sampleRate, numChannels, bitDepth);
}

function encodeWAV(samples, format, sampleRate, numChannels, bitDepth) {
  var bytesPerSample = bitDepth / 8;
  var blockAlign = numChannels * bytesPerSample;

  var buffer = new ArrayBuffer(44 + samples.length * bytesPerSample);
  var view = new DataView(buffer);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* RIFF chunk length */
  view.setUint32(4, 36 + samples.length * bytesPerSample, true);
  /* RIFF type */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw) */
  view.setUint16(20, format, true);
  /* channel count */
  view.setUint16(22, numChannels, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * blockAlign, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true);
  /* bits per sample */
  view.setUint16(34, bitDepth, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* data chunk length */
  view.setUint32(40, samples.length * bytesPerSample, true);
  if (format === 1) {
    // Raw PCM
    floatTo16BitPCM(view, 44, samples);
  } else {
    writeFloat32(view, 44, samples);
  }

  return buffer;
}

function interleave(inputL, inputR) {
  var length = inputL.length + inputR.length;
  var result = new Float32Array(length);

  var index = 0;
  var inputIndex = 0;

  while (index < length) {
    result[index++] = inputL[inputIndex];
    result[index++] = inputR[inputIndex];
    inputIndex++;
  }
  return result;
}

function writeFloat32(output, offset, input) {
  for (var i = 0; i < input.length; i++, offset += 4) {
    output.setFloat32(offset, input[i], true);
  }
}

function floatTo16BitPCM(output, offset, input) {
  for (var i = 0; i < input.length; i++, offset += 2) {
    var s = Math.max(-1, Math.min(1, input[i]));
    output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
}

function writeString(view, offset, string) {
  for (var i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
