/*
worklets-managed.mjs - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/superdough/superdough.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

export let ManagedAudioWorkletNode = null;
export let ManagedAudioWorkletProcessor = null;

const MAX_POOL_SIZE = 64;
const GRACE_SECONDS_POOLED = 0.5;

if (typeof AudioWorkletGlobalScope === 'undefined' && typeof AudioWorkletNode !== 'undefined') {
  ManagedAudioWorkletNode = class ManagedAudioWorkletNode extends AudioWorkletNode {
    static isManaged(processorName) {
      return (
        [
          'byte-beat-processor',
          'coarse-processor',
          'crush-processor',
          'distort-processor',
          'djf-processor',
          'ladder-processor',
          'lfo-processor',
          'phase-vocoder-processor',
          'pulse-oscillator',
          'shape-processor',
          'supersaw-oscillator',
          'wavetable-oscillator-processor',
        ].indexOf(processorName) !== -1
      );
    }
    static isSource(processorName) {
      return (
        ['byte-beat-processor', 'pulse-oscillator', 'supersaw-oscillator', 'wavetable-oscillator-processor'].indexOf(
          processorName,
        ) !== -1
      );
    }
    static isPooled(processorName) {
      return (
        [
          'byte-beat-processor',
          'coarse-processor',
          'crush-processor',
          'distort-processor',
          'ladder-processor',
          'lfo-processor',
          'phase-vocoder-processor',
          'pulse-oscillator',
          'shape-processor',
          'supersaw-oscillator',
          'wavetable-oscillator-processor',
        ].indexOf(processorName) !== -1
      );
    }
    static pool = new Map();
    static getWorklet(ac, processor, params, constructorOptions, reInitOptions) {
      let node;
      if (ManagedAudioWorkletNode.isPooled(processor)) {
        let pool = ManagedAudioWorkletNode.pool.get(processor);
        if (pool == null) {
          pool = { items: [], poolHit: 0, poolMiss: 0, poolFull: 0, poolMax: 0 };
          ManagedAudioWorkletNode.pool.set(processor, pool);
        }
        const items = pool.items;
        while (items.length) {
          const ref = items.pop();
          node = ref?.deref();
          if (node != null && node.context.currentTime <= node.validUntil) break;
        }
        if (node == null || node.context.currentTime > node.validUntil) {
          pool.poolMiss += 1;
          node = new ManagedAudioWorkletNode(ac, processor, params, constructorOptions, reInitOptions);
        } else {
          pool.poolHit += 1;
          node.init(reInitOptions);
          node.setParams(params);
        }
      } else {
        node = new ManagedAudioWorkletNode(ac, processor, params, constructorOptions, reInitOptions);
      }
      return node;
    }
    constructor(ac, processor, params, constructorOptions, reInitOptions) {
      // make sure graceSeconds is defined in processorOptions
      constructorOptions = constructorOptions ?? {};
      const processorOptions = constructorOptions.processorOptions ?? {};
      const graceSeconds =
        processorOptions.graceSeconds ?? (ManagedAudioWorkletNode.isPooled(processor) ? GRACE_SECONDS_POOLED : 0);
      processorOptions.graceSeconds = graceSeconds;
      constructorOptions.processorOptions = processorOptions;

      super(ac, processor, constructorOptions);
      this.graceSeconds = graceSeconds;
      this.processor = processor;
      this.port.onmessage = (e) => {
        const { type, payload } = e.data || {};
        if (type === 'ended') {
          this.endedReceived = true;
          this.onended && this.onended();
        }
      };
      this.init(reInitOptions);
      this.setParams(params);
    }
    init(reInitOptions) {
      this.started = false;
      this.stopLocked = true;
      this.stopCalled = false;
      this.endedReceived = false;
      this.validUntil = Number.POSITIVE_INFINITY;
      this.onended = null;
      this.isSource = ManagedAudioWorkletNode.isSource(this.processor);
      this.port.postMessage({ type: 'initialize', payload: reInitOptions });
    }
    setParams(params) {
      const now = this.context.currentTime;
      for (const [name, param] of this.parameters.entries()) {
        param.cancelScheduledValues(now);
        // Set values from `params` or restore defaults
        const target = params[name] !== undefined ? params[name] : param.defaultValue;
        param.setValueAtTime(target, now);
      }
    }
    start(when) {
      if (!this.isSource) throw new Error('InvalidStateError: Only a `source` ManagedAudioWorkletNode can be started');
      if (this.started) throw new Error('InvalidStateError: Node is already started');
      const now = this.context.currentTime;
      this.parameters.get('begin').setValueAtTime(when, now);
      this.started = true;
      this.stopLocked = false;
    }
    stop(when) {
      if (this.stopLocked) throw new Error('InvalidStateError: Only a started node can be stopped');
      this.stopCalled = true;
      const end = when ?? this.context.currentTime;
      const now = this.context.currentTime;
      this.parameters.get('end').setValueAtTime(end, now);
      this.validUntil = end + 0.9 * this.graceSeconds;
    }
    release() {
      if (!this.stopCalled || !this.endedReceived) {
        // stop the node immediatly to put it in a fast-path towards bail-out
        // but do not rely on the `ended` message async mechanism to call `onended`
        const onended = this.onended;
        this.onended = null;
        this.stopLocked = false;
        this.stop();
        onended && onended();
      }
      if (ManagedAudioWorkletNode.isPooled(this.processor)) {
        const pool = ManagedAudioWorkletNode.pool.get(this.processor);
        const items = pool.items;
        if (items.length < MAX_POOL_SIZE) {
          items.push(new WeakRef(this));
        } else {
          pool.poolFull += 1;
        }
        pool.poolMax = Math.max(pool.poolMax, items.length);
      }
    }
  };
}

if (typeof AudioWorkletGlobalScope !== 'undefined') {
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
}
