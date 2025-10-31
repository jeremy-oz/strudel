/**
 * Static list of available Strudel sounds
 * This list is used by the instrument mapper when superdough is not available (Node.js CLI)
 * Based on sounds available in superdough
 */

export const AVAILABLE_SOUNDS = [
  // General MIDI instruments (gm_*)
  'gm_piano',
  'gm_epiano1',
  'gm_epiano2',
  'gm_vibraphone',
  'gm_marimba',
  'gm_acoustic_bass',
  'gm_electric_bass_finger',
  'gm_electric_bass_pick',
  'gm_violin',
  'gm_cello',
  'gm_choir_aahs',
  'gm_voice_oohs',
  'gm_trumpet',
  'gm_trombone',
  'gm_french_horn',
  'gm_brass_section',
  'gm_soprano_sax',
  'gm_alto_sax',
  'gm_tenor_sax',
  'gm_oboe',
  'gm_english_horn',
  'gm_bassoon',
  'gm_clarinet',
  'gm_flute',
  'gm_pad_new_age',
  'gm_pad_warm',
  'gm_pad_poly',
  'gm_pad_choir',
  'gm_pad_bowed',
  'gm_pad_metallic',
  'gm_pad_halo',
  'gm_pad_sweep',
  'gm_string_ensemble_1',
  'gm_string_ensemble_2',

  // Drum sounds
  'bd', 'sd', 'hh', 'oh', 'ch', 'cp', 'cl',
  'ht', 'mt', 'lt', 'rim', 'perc',

  // Basic synth sounds
  'sawtooth', 'square', 'triangle', 'sine',
  'bass', 'lead',
];

/**
 * Mock soundMap for Node.js environments
 * Mimics the interface of superdough's soundMap
 */
export const mockSoundMap = {
  get: () => {
    const sounds = {};
    for (const name of AVAILABLE_SOUNDS) {
      sounds[name] = { available: true };
    }
    return sounds;
  }
};
