let bundles = new Map();

class GenericProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ready = false;

    // by default, the instance does nothing
    // it needs to be initialized by a message in the format
    // { bundleSig, bundleSrc, ...userData }
    // When unknown in the cache under the bundleSig key, the bundleSrc
    // is compiled and stored in the `bundles` Map. It is also available
    // during execution under `this.bundle`
    // The bundle is an object that MUST have :
    // - initialize(userData)
    // - process(audioCtx, inputs, outputs)
    // - release()
    // - ...custom keys

    this.port.onmessage = async (event) => {
      this.ready = false;
      if (this.previousBundleSig) {
        // in the case of instance re-use we need to cleanup previous bundle
        bundles.get(this.previousBundleSig).release.call(this);
        this.previousBundleSig = null;
      }

      let { begin, end, bundleSig, bundleSrc, payload } = event.data;

      // cache the bundle if not yet
      this.bundle = bundles.get(bundleSig);
      if (!this.bundle && bundleSrc) {
        this.bundle = Function(bundleSrc)();
        bundles.set(bundleSig, this.bundle);
      }
      if (!this.bundle) return;

      this.previousBundleSig = bundleSig;
      this.bundle.initialize.call(this, payload);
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

    return this.bundle.process.call(this, inputs, outputs);
  }
}
registerProcessor('generic-processor', GenericProcessor);
