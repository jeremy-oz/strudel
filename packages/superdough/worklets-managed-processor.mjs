/*
worklets-managed.mjs - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/superdough/superdough.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

export let ManagedAudioWorkletProcessor = null;
ManagedAudioWorkletProcessor = class ManagedAudioWorkletProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      ...(super.parameterDescriptors ?? []),
      {
        name: 'begin',
        defaultValue: -1,
        min: -1,
        max: Number.POSITIVE_INFINITY,
        automationRate: 'k-rate',
      },
      {
        name: 'end',
        defaultValue: -1,
        min: -1,
        max: Number.POSITIVE_INFINITY,
        automationRate: 'k-rate',
      },
    ];
  }
  constructor(options) {
    super(options);
    if (this.process !== ManagedAudioWorkletProcessor.prototype.process) {
      throw new Error(
        'ImplError: a subclass of ManagedAudioWorkletProcessor should not implement process. use processActive instead',
      );
    }
    this.graceSeconds = options.processorOptions.graceSeconds;
    this.initialized = false;
    this.endedArmed = true;
    this.port.onmessage = (e) => {
      const { type, payload } = e.data || {};
      if (type === 'initialize') {
        this.initialize(payload);
        this.initialized = true;
      } else {
        this.handlePortMessage(type, payload, e);
      }
    };
  }
  handlePortMessage(type, payload, e) {
    // can be implemented in the subclass
  }
  initialize(options) {
    // will be called in the subclass implementation
    // at creation time or when the WorkletNode is reused
  }
  process(inputs, outputs, params) {
    // `end` is known and has been reached for the first time
    if (this.endedArmed && params.end[0] >= 0 && currentTime >= params.end[0]) {
      this.endedArmed = false;
      this.port.postMessage({ type: 'ended' });
      this.initialized = false;
    }
    // `end` is known and grace period is over: bail out
    if (params.end[0] >= 0 && currentTime >= params.end[0] + this.graceSeconds) {
      return false;
    }
    // `end` is known and has been reached. start fast-path keep-alive
    // during grace period
    if (params.end[0] >= 0 && currentTime >= params.end[0]) {
      return true;
    }
    // at this stage :
    // - either `end` is known but not yet reached
    // - or `end` is unknown
    // it is time to re-arm the `ended` trigger if
    // it `ended` was sent in a previous life
    if (!this.endedArmed) {
      this.endedArmed = true;
    }
    // `begin` is unknown: fast-path keep-alive
    if (params.begin[0] < 0) return true;
    // `begin` is known but not yet reached: keep alive
    if (currentTime < params.begin[0]) return true;
    // `begin` has been reached and
    // `end` is either unknown or not yet reached

    // keep-alive fast-path if not yet initialized
    if (!this.initialized) {
      return true;
    }

    // => process data
    this.processActive(inputs, outputs, params);
    return true;
  }
  processActive(inputs, outputs, params) {
    throw new Error('ImplError; a subclass of ManagedAudioWorkletProcessor should always implement processActive');
  }
};
