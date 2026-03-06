/*
Extracted for Strudel from https://github.com/cwilso/Vocoder
------------------------------------------------
The MIT License (MIT)

Copyright (c) 2014 Chris Wilson
Copyright (c) 2026 Strudel Team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

export class Vocoder {
  ac; // audioContext

  vocoding = false;

  FILTER_QUALITY = 6; // The Q value for the carrier and modulator filters

  // output node of the vocoder
  outputGain;

  // modulatorInput is a simple GainNode used as an entry point into the graph
  // for the modulator signal
  modulatorInput;
  modulatorGain;
  modulatorGainValue = 1.0; // can be used to modify the input gain

  // carrierInput is a simple GainNode used as an entry point into the graph
  // several carrier algorithm are proposed
  carrierInput;

  // Carrier Noise. Noise node added to the carrier signal
  noiseBuffer;
  noiseNode;
  noiseGain;
  noiseGainValue = 0.2;

  // Carrier Sample.
  carrierSampleGain;
  carrierSampleGainValue = 0.0;

  // Carrier Synths.
  oscillatorNode;
  oscillatorType = 'custom';
  oscillatorGain;
  oscillatorGainValue = 1.0;
  oscillatorDetuneValue = 0;
  FOURIER_SIZE = 2048;
  wavetable;
  wavetableSignalGain;
  WAVETABLEBOOST = 40.0;
  SAWTOOTHBOOST = 0.4;

  // These are the arrays of nodes - the "columns" across the frequency band "rows"
  modFilterBands; // tuned bandpass filters
  modFilterPostGains; // post-filter gains.
  heterodynes; // gain nodes used to multiply bandpass X sine
  powers; // gain nodes used to multiply prev out by itself
  lpFilters; // tuned LP filters to remove doubled copy of product
  lpFilterPostGains; // gain nodes for tuning input to waveshapers
  carrierBands; // tuned bandpass filters, same as modFilterBands but in carrier chain
  carrierFilterPostGains; // post-bandpass gain adjustment
  carrierBandGains; // these are the "control gains" driven by the lpFilters

  vocoderBands;
  numVocoderBands;

  hpFilterGain;

  constructor(audioContext) {
    this.init(audioContext);
  }

  shutOffCarrier() {
    this.oscillatorNode.stop(0);
    this.oscillatorNode = null;
    this.noiseNode.stop(0);
    this.noiseNode = null;
  }

  selectSawtooth() {
    if (this.wavetableSignalGain) this.wavetableSignalGain.gain.value = this.SAWTOOTHBOOST;
    if (this.oscillatorNode) this.oscillatorNode.type = 'sawtooth';
  }

  selectWavetable() {
    if (this.wavetableSignalGain) this.wavetableSignalGain.gain.value = this.WAVETABLEBOOST;
    if (this.oscillatorNode)
      this.oscillatorNode.setPeriodicWave
        ? this.oscillatorNode.setPeriodicWave(this.wavetable)
        : this.oscillatorNode.setWaveTable(this.wavetable);
    this.wavetableSignalGain.gain.value = this.WAVETABLEBOOST;
  }

  setCarrierNodeGain(value) {
    this.carrierSampleGainValue = value;
    this.carrierSampleGain.gain.value = this.carrierSampleGainValue;
  }

  // this function will algorithmically re-calculate vocoder bands, distributing evenly
  // from startFreq to endFreq, splitting evenly (logarhythmically) into a given numBands.
  // The function places this info into the global vocoderBands and numVocoderBands variables.
  generateVocoderBands(startFreq, endFreq, numBands) {
    // Remember: 1200 cents in octave, 100 cents per semitone

    const totalRangeInCents = (1200 * Math.log(endFreq / startFreq)) / Math.LN2;
    const centsPerBand = totalRangeInCents / numBands;
    const scale = Math.pow(2, centsPerBand / 1200); // This is the scaling for successive bands

    this.vocoderBands = [];
    let currentFreq = startFreq;

    for (let i = 0; i < numBands; i++) {
      this.vocoderBands[i] = new Object();
      this.vocoderBands[i].frequency = currentFreq;
      //console.log( "Band " + i + " centered at " + currentFreq + "Hz" );
      currentFreq = currentFreq * scale;
    }

    this.numVocoderBands = numBands;
  }

  loadNoiseBuffer() {
    // create a 5-second buffer of noise
    const lengthInSamples = 5 * this.ac.sampleRate;
    this.noiseBuffer = this.ac.createBuffer(1, lengthInSamples, this.ac.sampleRate);
    const bufferData = this.noiseBuffer.getChannelData(0);

    for (var i = 0; i < lengthInSamples; ++i) {
      bufferData[i] = 2 * Math.random() - 1; // -1 to +1
    }
  }

  initBandpassFilters() {
    // When this function is called, the carrierNode and modulatorAnalyser
    // may not already be created.  Create placeholder nodes for them.
    this.modulatorInput = this.ac.createGain();
    this.modulatorGain = this.ac.createGain();
    this.modulatorGain.gain.value = this.modulatorGainValue;
    this.modulatorInput.connect(this.modulatorGain);

    this.carrierInput = this.ac.createGain();

    this.outputGain = this.ac.createGain();
    //outputGain.connect(audioContext.destination);

    this.modFilterBands ??= new Array();
    this.modFilterPostGains ??= new Array();
    this.heterodynes ??= new Array();
    this.powers ??= new Array();
    this.lpFilters ??= new Array();
    this.lpFilterPostGains ??= new Array();
    this.carrierBands ??= new Array();
    this.carrierFilterPostGains ??= new Array();
    this.carrierBandGains ??= new Array();

    // populate a waveShaperCurve that does an abs()
    const waveShaperCurve = new Float32Array(65536);
    const n = 65536;
    const n2 = n / 2;
    for (let i = 0; i < n2; ++i) {
      const x = i / n2;
      waveShaperCurve[n2 + i] = x;
      waveShaperCurve[n2 - i - 1] = x;
    }

    // Set up a high-pass filter to add back in the fricatives, etc.
    // (this isn't used by default in the "production" version, as I hid the slider)
    const hpFilter = this.ac.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.value = 8000; // or use vocoderBands[numVocoderBands-1].frequency;
    hpFilter.Q.value = 1; //  no peaking
    this.modulatorGain.connect(hpFilter);

    this.hpFilterGain = this.ac.createGain();
    this.hpFilterGain.gain.value = 0.0;

    hpFilter.connect(this.hpFilterGain);
    this.hpFilterGain.connect(this.outputGain);

    //clear the arrays
    this.modFilterBands.length = 0;
    this.modFilterPostGains.length = 0;
    this.heterodynes.length = 0;
    this.powers.length = 0;
    this.lpFilters.length = 0;
    this.lpFilterPostGains.length = 0;
    this.carrierBands.length = 0;
    this.carrierFilterPostGains.length = 0;
    this.carrierBandGains.length = 0;

    const rectifierCurve = new Float32Array(65536);
    for (let i = -32768; i < 32768; i++) rectifierCurve[i + 32768] = (i > 0 ? i : -i) / 32768;

    for (let i = 0; i < this.numVocoderBands; i++) {
      // CREATE THE MODULATOR CHAIN
      // create the bandpass filter in the modulator chain
      const modulatorFilter = this.ac.createBiquadFilter();
      modulatorFilter.type = 'bandpass'; // Bandpass filter
      modulatorFilter.frequency.value = this.vocoderBands[i].frequency;
      modulatorFilter.Q.value = this.FILTER_QUALITY; //  initial quality
      this.modulatorGain.connect(modulatorFilter);
      this.modFilterBands.push(modulatorFilter);

      // Now, create a second bandpass filter tuned to the same frequency -
      // this turns our second-order filter into a 4th-order filter,
      // which has a steeper rolloff/octave
      const secondModulatorFilter = this.ac.createBiquadFilter();
      secondModulatorFilter.type = 'bandpass'; // Bandpass filter
      secondModulatorFilter.frequency.value = this.vocoderBands[i].frequency;
      secondModulatorFilter.Q.value = this.FILTER_QUALITY; //  initial quality
      modulatorFilter.chainedFilter = secondModulatorFilter;
      modulatorFilter.connect(secondModulatorFilter);

      // create a post-filtering gain to bump the levels up.
      const modulatorFilterPostGain = this.ac.createGain();
      modulatorFilterPostGain.gain.value = 6;
      secondModulatorFilter.connect(modulatorFilterPostGain);
      this.modFilterPostGains.push(modulatorFilterPostGain);

      // Create the sine oscillator for the heterodyne
      const heterodyneOscillator = this.ac.createOscillator();
      heterodyneOscillator.frequency.value = this.vocoderBands[i].frequency;

      heterodyneOscillator.start(0);

      // Create the node to multiply the sine by the modulator
      const heterodyne = this.ac.createGain();
      modulatorFilterPostGain.connect(heterodyne);
      heterodyne.gain.value = 0.0; // audio-rate inputs are summed with initial intrinsic value
      heterodyneOscillator.connect(heterodyne.gain);

      const heterodynePostGain = this.ac.createGain();
      heterodynePostGain.gain.value = 2.0; // GUESS:  boost
      heterodyne.connect(heterodynePostGain);
      this.heterodynes.push(heterodynePostGain);

      // Create the rectifier node
      const rectifier = this.ac.createWaveShaper();
      rectifier.curve = rectifierCurve;
      heterodynePostGain.connect(rectifier);

      // Create the lowpass filter to mask off the difference (near zero)
      const lpFilter = this.ac.createBiquadFilter();
      lpFilter.type = 'lowpass'; // Lowpass filter
      lpFilter.frequency.value = 5.0; // Guesstimate!  Mask off 20Hz and above.
      lpFilter.Q.value = 1; // don't need a peak
      lpFilter.channelCount = 2;
      lpFilter.channelCountMode = 'explicit';
      this.lpFilters.push(lpFilter);
      rectifier.connect(lpFilter);

      const lpFilterPostGain = this.ac.createGain();
      lpFilterPostGain.gain.value = 1.0;
      lpFilter.connect(lpFilterPostGain);
      this.lpFilterPostGains.push(lpFilterPostGain);

      const waveshaper = this.ac.createWaveShaper();
      waveshaper.curve = waveShaperCurve;
      lpFilterPostGain.connect(waveshaper);

      // Create the bandpass filter in the carrier chain
      const carrierFilter = this.ac.createBiquadFilter();
      carrierFilter.type = 'bandpass';
      carrierFilter.frequency.value = this.vocoderBands[i].frequency;
      carrierFilter.Q.value = this.FILTER_QUALITY;
      this.carrierBands.push(carrierFilter);
      this.carrierInput.connect(carrierFilter);

      // We want our carrier filters to be 4th-order filter too.
      const secondCarrierFilter = this.ac.createBiquadFilter();
      secondCarrierFilter.type = 'bandpass'; // Bandpass filter
      secondCarrierFilter.frequency.value = this.vocoderBands[i].frequency;
      secondCarrierFilter.Q.value = this.FILTER_QUALITY; //  initial quality
      carrierFilter.chainedFilter = secondCarrierFilter;
      carrierFilter.connect(secondCarrierFilter);

      const carrierFilterPostGain = this.ac.createGain();
      carrierFilterPostGain.gain.value = 10.0;
      secondCarrierFilter.connect(carrierFilterPostGain);
      this.carrierFilterPostGains.push(carrierFilterPostGain);

      // Create the carrier band gain node
      const bandGain = this.ac.createGain();
      this.carrierBandGains.push(bandGain);
      carrierFilterPostGain.connect(bandGain);
      bandGain.gain.value = 0.0; // audio-rate inputs are summed with initial intrinsic value
      waveshaper.connect(bandGain.gain); // connect the lp controller

      bandGain.connect(this.outputGain);
    }

    // Now set up our wavetable stuff.
    const real = new Float32Array(this.FOURIER_SIZE);
    const imag = new Float32Array(this.FOURIER_SIZE);
    real[0] = 0.0;
    imag[0] = 0.0;
    for (let i = 1; i < this.FOURIER_SIZE; i++) {
      real[i] = 1.0;
      imag[i] = 1.0;
    }

    this.wavetable = this.ac.createPeriodicWave
      ? this.ac.createPeriodicWave(real, imag)
      : this.ac.createWaveTable(real, imag);

    this.loadNoiseBuffer();
  }

  setupVocoderGraph() {
    this.initBandpassFilters();
  }

  // this method can be used to setup the carrier wave
  createCarriersAndPlay(output) {
    this.carrierSampleGain = this.ac.createGain();
    this.carrierSampleGain.gain.value = this.carrierSampleGainValue;
    this.carrierSampleGain.connect(output);

    // The wavetable signal needs a boost.
    this.wavetableSignalGain = this.ac.createGain();

    this.oscillatorNode = this.ac.createOscillator();
    if (this.oscillatorType == 'custom') {
      // wavetable
      this.oscillatorNode.setPeriodicWave
        ? this.oscillatorNode.setPeriodicWave(this.wavetable)
        : this.oscillatorNode.setWaveTable(this.wavetable);
      this.wavetableSignalGain.gain.value = this.WAVETABLEBOOST;
    } else {
      this.oscillatorNode.type = this.oscillatorType;
      this.wavetableSignalGain.gain.value = this.SAWTOOTHBOOST;
    }
    this.oscillatorNode.frequency.value = 110;
    this.oscillatorNode.detune.value = this.oscillatorDetuneValue;
    this.oscillatorNode.connect(this.wavetableSignalGain);

    this.oscillatorGain = this.ac.createGain();
    this.oscillatorGain.gain.value = this.oscillatorGainValue;

    this.wavetableSignalGain.connect(this.oscillatorGain);
    this.oscillatorGain.connect(output);

    this.noiseNode = this.ac.createBufferSource();
    this.noiseNode.buffer = this.noiseBuffer;
    this.noiseNode.loop = true;
    this.noiseGain = this.ac.createGain();
    this.noiseGain.gain.value = this.noiseGainValue;
    this.noiseNode.connect(this.noiseGain);

    this.noiseGain.connect(output);
    this.oscillatorNode.start(0);
    this.noiseNode.start(0);
    //carrierSampleNode.start(0);
  }

  vocode() {
    if (this.vocoding) {
      this.shutOffCarrier();
      this.vocoding = false;
      return;
    }

    this.createCarriersAndPlay(this.carrierInput);
    this.vocoding = true;
  }

  // Initialization function for the page.
  init(ctx) {
    this.ac = ctx;
    this.generateVocoderBands(55, 7040, 28);
    // Set up the vocoder chains
    this.setupVocoderGraph();
    this.vocode();
  }
}
