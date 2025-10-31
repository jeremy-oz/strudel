// Public API exports for @strudel/midi-import

// MIDI file parsing
export { parseMidiFile, isValidMidiFile, extractMetadata, extractTracks } from './midi-import.mjs';

// Track analysis
export {
  isDrumTrack,
  extractProgramChange,
  extractMidiChannel,
  enrichTrackMetadata
} from './track-analyzer.mjs';

// Instrument mapping
export {
  getBestInstrument,
  searchInAvailableSounds,
  getInstrumentByProgram,
  mapDrumNote,
  mapMelodicInstrument
} from './instrument-mapper.mjs';

// Chord generation
export {
  detectKey,
  voiceChords,
  generateChordProgression
} from './chord-generator.mjs';

// Pattern conversion
export {
  convertTrackToPattern,
  analyzeTrack,
  noteNumberToName,
  formatPatternCode,
  splitTrackByPitch,
  convertTrackWithSplit
} from './midi-to-pattern.mjs';
