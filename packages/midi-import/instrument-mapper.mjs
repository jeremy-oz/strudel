/*
 * Instrument Mapper
 * Maps MIDI track metadata to optimal Strudel instruments
 */

import { isDrumTrack } from './track-analyzer.mjs';

// GM Program to Strudel sound mapping (128 entries, 0-127)
// Based on General MIDI Level 1 Sound Set standard
const GM_PROGRAM_MAP = {
  // Piano (0-7)
  0: 'gm_piano',
  1: 'gm_piano', // Bright Acoustic Piano
  2: 'gm_epiano1', // Electric Grand Piano
  3: 'gm_piano', // Honky-tonk Piano
  4: 'gm_epiano1',
  5: 'gm_epiano2',
  6: 'gm_piano', // Harpsichord
  7: 'gm_piano', // Clavinet

  // Chromatic Percussion (8-15)
  8: 'gm_piano', // Celesta
  9: 'gm_piano', // Glockenspiel
  10: 'gm_piano', // Music Box
  11: 'gm_vibraphone',
  12: 'gm_marimba',
  13: 'gm_piano', // Xylophone
  14: 'gm_piano', // Tubular Bells
  15: 'gm_piano', // Dulcimer

  // Organ (16-23)
  16: 'gm_organ',
  17: 'gm_organ', // Percussive Organ
  18: 'gm_organ', // Rock Organ
  19: 'gm_organ', // Church Organ
  20: 'gm_organ', // Reed Organ
  21: 'gm_organ', // Accordion
  22: 'gm_harmonica',
  23: 'gm_harmonica', // Tango Accordion

  // Guitar (24-31)
  24: 'gm_guitar_nylon',
  25: 'gm_electric_guitar_clean',
  26: 'gm_electric_guitar_clean', // Electric Guitar (jazz)
  27: 'gm_electric_guitar_clean',
  28: 'gm_electric_guitar_muted',
  29: 'gm_overdrive_guitar',
  30: 'gm_distortion_guitar',
  31: 'gm_guitar_harmonics',

  // Bass (32-39)
  32: 'gm_acoustic_bass',
  33: 'gm_electric_bass_finger',
  34: 'gm_electric_bass_pick',
  35: 'gm_fretless_bass',
  36: 'gm_slap_bass_1',
  37: 'gm_slap_bass_2',
  38: 'gm_synth_bass_1',
  39: 'gm_synth_bass_2',

  // Strings (40-47)
  40: 'gm_violin',
  41: 'gm_viola',
  42: 'gm_cello',
  43: 'gm_contrabass',
  44: 'gm_tremolo_strings',
  45: 'gm_pizzicato_strings',
  46: 'gm_orchestral_harp',
  47: 'gm_timpani',

  // Ensemble (48-55)
  48: 'gm_string_ensemble_1',
  49: 'gm_string_ensemble_2',
  50: 'gm_synth_strings_1',
  51: 'gm_synth_strings_2',
  52: 'gm_choir_aahs',
  53: 'gm_voice_oohs',
  54: 'gm_synth_choir',
  55: 'gm_orchestra_hit',

  // Brass (56-63)
  56: 'gm_trumpet',
  57: 'gm_trombone',
  58: 'gm_tuba',
  59: 'gm_muted_trumpet',
  60: 'gm_french_horn',
  61: 'gm_brass_section',
  62: 'gm_synth_brass_1',
  63: 'gm_synth_brass_2',

  // Reed (64-71)
  64: 'gm_soprano_sax',
  65: 'gm_alto_sax',
  66: 'gm_tenor_sax',
  67: 'gm_baritone_sax',
  68: 'gm_oboe',
  69: 'gm_english_horn',
  70: 'gm_bassoon',
  71: 'gm_clarinet',

  // Pipe (72-79)
  72: 'gm_piccolo',
  73: 'gm_flute',
  74: 'gm_recorder',
  75: 'gm_pan_flute',
  76: 'gm_blown_bottle',
  77: 'gm_shakuhachi',
  78: 'gm_whistle',
  79: 'gm_ocarina',

  // Synth Lead (80-87)
  80: 'gm_lead_1_square',
  81: 'gm_lead_2_sawtooth',
  82: 'gm_lead_3_calliope',
  83: 'gm_lead_4_chiff',
  84: 'gm_lead_5_charang',
  85: 'gm_lead_6_voice',
  86: 'gm_lead_7_fifths',
  87: 'gm_lead_8_bass_lead',

  // Synth Pad (88-95)
  88: 'gm_pad_1_new_age',
  89: 'gm_pad_2_warm',
  90: 'gm_pad_3_polysynth',
  91: 'gm_pad_4_choir',
  92: 'gm_pad_5_bowed',
  93: 'gm_pad_6_metallic',
  94: 'gm_pad_7_halo',
  95: 'gm_pad_8_sweep',

  // Synth Effects (96-103)
  96: 'gm_fx_1_rain',
  97: 'gm_fx_2_soundtrack',
  98: 'gm_fx_3_crystal',
  99: 'gm_fx_4_atmosphere',
  100: 'gm_fx_5_brightness',
  101: 'gm_fx_6_goblins',
  102: 'gm_fx_7_echoes',
  103: 'gm_fx_8_sci_fi',

  // Ethnic (104-111)
  104: 'gm_sitar',
  105: 'gm_banjo',
  106: 'gm_shamisen',
  107: 'gm_koto',
  108: 'gm_kalimba',
  109: 'gm_bagpipe',
  110: 'gm_fiddle',
  111: 'gm_shanai',

  // Percussive (112-119)
  112: 'gm_tinkle_bell',
  113: 'gm_agogo',
  114: 'gm_steel_drums',
  115: 'gm_woodblock',
  116: 'gm_taiko_drum',
  117: 'gm_melodic_tom',
  118: 'gm_synth_drum',
  119: 'gm_reverse_cymbal',

  // Sound Effects (120-127)
  120: 'gm_guitar_fret_noise',
  121: 'gm_breath_noise',
  122: 'gm_seashore',
  123: 'gm_bird_tweet',
  124: 'gm_telephone_ring',
  125: 'gm_helicopter',
  126: 'gm_applause',
  127: 'gm_gunshot',
};

// GM Drum Map (MIDI note → Strudel drum sound)
// Based on General MIDI Level 1 Percussion Key Map (notes 35-81)
const GM_DRUM_MAP = {
  35: 'bd',   // Acoustic Bass Drum
  36: 'bd',   // Bass Drum 1
  37: 'rim',  // Side Stick
  38: 'sd',   // Acoustic Snare
  39: 'cp',   // Hand Clap
  40: 'sd',   // Electric Snare
  41: 'lt',   // Low Floor Tom
  42: 'hh',   // Closed Hi-Hat
  43: 'lt',   // High Floor Tom
  44: 'hh',   // Pedal Hi-Hat
  45: 'mt',   // Low Tom
  46: 'oh',   // Open Hi-Hat
  47: 'mt',   // Low-Mid Tom
  48: 'ht',   // Hi-Mid Tom
  49: 'cy',   // Crash Cymbal 1
  50: 'ht',   // High Tom
  51: 'ride', // Ride Cymbal 1
  52: 'cy',   // Chinese Cymbal
  53: 'ride', // Ride Bell
  54: 'perc', // Tambourine
  55: 'cy',   // Splash Cymbal
  56: 'perc', // Cowbell
  57: 'cr',   // Crash Cymbal 2
  58: 'perc', // Vibraslap
  59: 'ride', // Ride Cymbal 2
  60: 'perc', // Hi Bongo
  61: 'perc', // Low Bongo
  62: 'perc', // Mute Hi Conga
  63: 'perc', // Open Hi Conga
  64: 'perc', // Low Conga
  65: 'ht',   // High Timbale
  66: 'mt',   // Low Timbale
  67: 'perc', // High Agogo
  68: 'perc', // Low Agogo
  69: 'perc', // Cabasa
  70: 'perc', // Maracas
  71: 'perc', // Short Whistle
  72: 'perc', // Long Whistle
  73: 'perc', // Short Guiro
  74: 'perc', // Long Guiro
  75: 'perc', // Claves
  76: 'perc', // Hi Wood Block
  77: 'perc', // Low Wood Block
  78: 'perc', // Mute Cuica
  79: 'perc', // Open Cuica
  80: 'perc', // Mute Triangle
  81: 'perc', // Open Triangle
};

/**
 * Get Strudel instrument name from GM program number
 * @param {number} program - MIDI program number (0-127)
 * @returns {string} Strudel sound name, or 'sawtooth' as fallback
 */
export function getInstrumentByProgram(program) {
  return GM_PROGRAM_MAP[program] || 'sawtooth';
}

/**
 * Map MIDI drum note to Strudel drum sound
 * @param {number} midiNote - MIDI note number (typically 35-81 for drums)
 * @returns {string} Strudel drum sound name, or 'perc' as fallback
 */
export function mapDrumNote(midiNote) {
  return GM_DRUM_MAP[midiNote] || 'perc';
}

/**
 * Search for best matching sound in available sounds using 3-step algorithm
 * @param {string} query - Search query (e.g., track name)
 * @param {Object} soundMap - Strudel soundMap from superdough
 * @returns {string|null} Best matching sound name, or null if no match
 */
export function searchInAvailableSounds(query, soundMap) {
  if (!query) return null;

  const q = query.toLowerCase();
  const availableSounds = Object.keys(soundMap.get());

  // 1. Try exact match
  if (availableSounds.includes(q)) {
    return q;
  }

  // 2. Try substring match in sound names
  for (const soundName of availableSounds) {
    if (soundName.includes(q) || q.includes(soundName)) {
      return soundName;
    }
  }

  // 3. Try word-by-word match
  const words = q.split(/[\s_]+/);
  for (const soundName of availableSounds) {
    const soundWords = soundName.split('_');
    const matchCount = words.filter(word =>
      soundWords.some(sw => sw.includes(word) || word.includes(sw))
    ).length;

    if (matchCount >= words.length / 2) {
      return soundName;
    }
  }

  return null; // No match found
}

/**
 * Map melodic instrument using program, track name search, or pitch range fallback
 * @param {string} trackName - Track name from MIDI
 * @param {number|null} program - MIDI program number (0-127) or null
 * @param {Object} soundMap - Strudel soundMap from @strudel/superdough
 * @param {Object} pitchRange - {min, max} pitch range of track
 * @returns {string} Strudel sound name
 */
export function mapMelodicInstrument(trackName, program, soundMap, pitchRange = { min: 60, max: 72 }) {
  // 1. IF program change exists: use GM_PROGRAM_MAP
  if (program !== null && program !== undefined) {
    return getInstrumentByProgram(program);
  }

  // 2. IF no program: search trackName in available sounds
  if (trackName) {
    const searchResult = searchInAvailableSounds(trackName, soundMap);
    if (searchResult) {
      return searchResult;
    }
  }

  // 3. Pitch range fallback
  const avgPitch = (pitchRange.min + pitchRange.max) / 2;
  if (avgPitch < 60) {
    return 'bass';
  } else if (avgPitch <= 80) {
    return 'sawtooth';
  } else {
    return 'square';
  }
}

/**
 * Get best instrument combining all available info (orchestration function)
 * @param {Object} track - Enriched track object with program, channel, trackName, pitchRange
 * @param {Object} soundMap - Strudel soundMap from @strudel/superdough
 * @returns {string} Selected Strudel instrument
 */
export function getBestInstrument(track, soundMap) {
  // Detect if track is drums
  const isDrum = isDrumTrack(track, track.channel, track.program);

  // For drum tracks, return default drum sound (bd = bass drum)
  if (isDrum) {
    return 'bd';
  }

  // For melodic tracks, use melodic instrument mapping
  return mapMelodicInstrument(
    track.trackName,
    track.program,
    soundMap,
    track.pitchRange
  );
}
