let backends = new Map();

class GenericProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ready = false;

    // by default, the instance does nothing
    // it needs to be initialized by a message in the format
    // { backendSig, backendSrc, payload }
    // When unknown in the cache under the backendSig key, the backendSrc
    // is compiled and stored in the `backends` Map. It is also available
    // during execution under `this.backend`
    // The backend is an object that MUST have :
    // - initialize(payload)
    // - process(inputs, outputs)
    // - release()
    // - ...custom keys

    this.port.onmessage = async (event) => {
      this.ready = false;
      if (this.previousBackendSig) {
        // in the case of instance re-use we need to cleanup previous backend
        backends.get(this.previousBackendSig).release.call(this);
        this.previousBackendSig = null;
        this.begin = null;
        this.end = null;
      }

      let { begin, end, backendSig, backendSrc, payload } = event.data;

      // cache the backend if not yet
      this.backend = backends.get(backendSig);
      if (!this.backend && backendSrc) {
        this.backend = Function(backendSrc)();
        backends.set(backendSig, this.backend);
      }
      if (!this.backend) return;

      this.previousBackendSig = backendSig;
      this.backend.initialize.call(this, payload);
      this.begin = begin;
      this.end = end;
      this.ready = true;
    };
  }
  process(inputs, outputs) {
    // ~ generic block for node pooling taken from supersaw
    // modified for
    // - this.begin/this.end instead of params
    // - handling of !ready
    const begin = this.begin ?? -1;
    const end = this.end ?? -1;
    const beginDefined = begin >= 0;
    const endDefined = end >= 0;
    // We give a 0.5s grace period (for node pooling) before termination
    const shouldTerminate = endDefined && currentTime >= end + 0.5;
    const ended = endDefined && currentTime >= end;
    const notStarted = currentTime <= begin;
    if (shouldTerminate) {
      return false;
    } else if (ended || notStarted || !beginDefined || !this.ready) {
      return true;
    }

    return this.backend.process.call(this, inputs, outputs);
  }
}
registerProcessor('generic-processor', GenericProcessor);
