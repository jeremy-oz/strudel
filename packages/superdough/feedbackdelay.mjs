// if (typeof DelayNode !== 'undefined') {
//   class FeedbackDelayNode extends DelayNode {
//     constructor(ac, wet, time, feedback) {
//       super(ac);
//       wet = Math.abs(wet);
//       this.delayTime.value = time;

//       this.feedbackGain = ac.createGain();
//       this.feedbackGain.gain.value = Math.min(Math.abs(feedback), 0.995);
//       this.feedback = this.feedbackGain.gain;

//       this.delayGain = ac.createGain();
//       this.delayGain.gain.value = wet;

//       this.connect(this.feedbackGain);
//       this.connect(this.delayGain);
//       this.feedbackGain.connect(this);

//       this.connect = (target) => this.delayGain.connect(target);
//       return this;
//     }
//     start(t) {
//       this.delayGain.gain.setValueAtTime(this.delayGain.gain.value, t + this.delayTime.value);
//     }
//   }

//   BaseAudioContext.prototype.createFeedbackDelay = function (wet, time, feedback) {
//     return new FeedbackDelayNode(this, wet, time, feedback);
//   };
// }

// feedbackdelay.mjs — drift-free feedback delay via AudioWorklet
// Processor is registered in worklets.mjs (loaded before this runs)

class FeedbackDelayNode extends AudioWorkletNode {
  constructor(ac, params) {
    super(ac, 'feedback-delay-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });

    this._modOsc = ac.createOscillator();
    this._modGain = ac.createGain();
    this._modOsc.connect(this._modGain).connect(this.parameters.get('time'));
    this._modOsc.start();

    this.update(params);
  }

  _updateWorkletParams(params, t) {
    for (const key in params) {
      const value = params[key];
      const param = this.parameters.get(key);
      if (param && param.value !== value) param.setValueAtTime(value ?? param.defaultValue, t);
    }
  }

  update(params, t = 0) {
    let { modRate, modDepth, pingpong, ...workletParams } = params;
    modDepth = modDepth ?? 0;
    console.log(modDepth)
    const usePingpong = Number(pingpong !== undefined);
    const usePingpongParam = this.parameters.get('usePingpong');
    const pingpongParam = this.parameters.get('pingpong');
    if (this._modGain.gain.value !== modDepth) this._modGain.gain.setValueAtTime(modDepth, t);
    if (modDepth > 0 && this._modOsc.frequency.value !== modRate) this._modOsc.frequency.setValueAtTime(modRate, t);
    if (usePingpongParam.value !== usePingpong) usePingpongParam.setValueAtTime(usePingpong, t);
    if (usePingpong && pingpongParam.value !== pingpong) pingpongParam.setValueAtTime(pingpong, t);
    this._updateWorkletParams(workletParams, t);
  }

  disconnect() {
    super.disconnect();
    this._modOsc.stop();
    this._modOsc.disconnect();
    this._modGain.disconnect();
  }
}

if (typeof AudioWorkletNode !== 'undefined') {
  BaseAudioContext.prototype.createFeedbackDelay = function (params) {
    return new FeedbackDelayNode(this, params);
  };
}
