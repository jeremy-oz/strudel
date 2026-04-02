class FeedbackDelayNode extends AudioWorkletNode {
  constructor(ac, params) {
    super(ac, 'feedback-delay-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    this.update(params);
  }

  update(params, t = 0) {
    for (const name in params) {
      const value = params[name];
      if (name === 'pingpong') {
        const usePingpong = Number(value !== undefined);
        const param = this.parameters.get('usePingpong');
        if (param.value !== usePingpong) param.setValueAtTime(usePingpong, t);
        if (!usePingpong) continue;
      }
      const param = this.parameters.get(name);
      if (param && param.value !== value) param.setValueAtTime(value ?? param.defaultValue, t);
    }
  }
}

if (typeof AudioWorkletNode !== 'undefined') {
  BaseAudioContext.prototype.createFeedbackDelay = function (params) {
    return new FeedbackDelayNode(this, params);
  };
}
