/**
 * Chord Generation Module
 * Detects musical keys and generates chord progressions from melodies
 * Uses @tonaljs/tonal for proper music theory
 */

import { Note, Scale, Chord } from '@tonaljs/tonal';

// All 12 pitch classes
const ALL_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Scale templates: intervals present in each scale (1 = present, 0 = absent)
const SCALE_TEMPLATES = {
  major: [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1], // C D E F G A B
  minor: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0], // C D Eb F G Ab Bb (natural minor)
};

/**
 * Build pitch class histogram from note array
 * @param {Array} notes - Array of note names ['c4', 'd4', 'e4', ...]
 * @returns {Array} Histogram of 12 pitch classes (0-11)
 */
function buildPitchHistogram(notes) {
  const histogram = new Array(12).fill(0);

  for (const noteName of notes) {
    try {
      const note = Note.get(noteName);
      if (note.chroma !== undefined && note.chroma !== null) {
        histogram[note.chroma]++;
      }
    } catch (e) {
      // Skip invalid notes
    }
  }

  return histogram;
}

/**
 * Calculate correlation between histogram and scale template
 * @param {Array} histogram - Pitch class histogram
 * @param {Array} template - Scale template (1s and 0s)
 * @param {string} key - Root key (e.g., 'C', 'D', ...)
 * @returns {number} Correlation score (0-1)
 */
function correlate(histogram, template, key) {
  const note = Note.get(key);
  if (!note || note.chroma === undefined) return 0;

  const keyIndex = note.chroma;

  // Rotate template to match key
  const rotatedTemplate = [
    ...template.slice(keyIndex),
    ...template.slice(0, keyIndex),
  ];

  // Calculate dot product (sum of matching values)
  let dotProduct = 0;
  let histogramSum = 0;
  let templateSum = 0;

  for (let i = 0; i < 12; i++) {
    dotProduct += histogram[i] * rotatedTemplate[i];
    histogramSum += histogram[i] * histogram[i];
    templateSum += rotatedTemplate[i] * rotatedTemplate[i];
  }

  // Pearson correlation coefficient
  if (histogramSum === 0 || templateSum === 0) return 0;

  const correlation = dotProduct / (Math.sqrt(histogramSum) * Math.sqrt(templateSum));

  // Normalize to 0-1 range
  return (correlation + 1) / 2;
}

/**
 * Detect musical key from note array
 * @param {Array} notes - Array of note names ['c4', 'd4', 'e4', ...]
 * @returns {Object|null} { key: 'C', scale: 'major', confidence: 0.8 } or null if confidence < 0.5
 */
export function detectKey(notes) {
  if (!notes || notes.length === 0) {
    return null;
  }

  // Count pitch class occurrences
  const histogram = buildPitchHistogram(notes);

  // Test against all keys
  const scores = [];
  for (const key of ALL_KEYS) {
    for (const scale of ['major', 'minor']) {
      const template = SCALE_TEMPLATES[scale];
      const score = correlate(histogram, template, key);
      scores.push({ key, scale, score });
    }
  }

  // Return best match
  const best = scores.sort((a, b) => b.score - a.score)[0];

  // Return null if confidence is too low
  if (best.score < 0.5) {
    return null;
  }

  return {
    key: best.key,
    scale: best.scale,
    confidence: best.score
  };
}

/**
 * Create chord voicings from chord names
 * @param {Array} chordNames - ['Cmaj', 'Fmaj', 'G7', ...]
 * @param {string} rootOctave - Base octave (e.g., '3' for bass range)
 * @returns {Array} Array of chord note arrays
 */
export function voiceChords(chordNames, rootOctave = '3') {
  return chordNames.map(chordName => {
    try {
      const chord = Chord.get(chordName);
      if (!chord.notes || chord.notes.length === 0) {
        return [];
      }

      // Add octave to notes
      return chord.notes.map((note, i) => {
        const octave = parseInt(rootOctave) + Math.floor(i / 7);
        return `${note}${octave}`;
      });
    } catch (e) {
      return [];
    }
  });
}

/**
 * Generate chord progression for a melody pattern
 * @param {Array} notes - Array of {note, time} objects from melody
 * @param {Object} options - {
 *   tempo: 120,
 *   timeSignature: {numerator: 4, denominator: 4},
 *   progression: 'auto', // or ['C', 'F', 'G', 'C']
 *   instrument: 'gm_pad_1_new_age'
 * }
 * @returns {string|null} Strudel pattern code for chords, or null if failed
 */
export function generateChordProgression(notes, options = {}) {
  const opts = {
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    progression: 'auto',
    instrument: 'gm_pad_1_new_age',
    ...options,
  };

  // Extract note names from note objects
  const noteNames = notes.map(n => n.note || n);

  // Detect key
  const keyInfo = detectKey(noteNames);
  if (!keyInfo) {
    return null; // Could not detect key
  }

  // Select progression pattern
  let chordNames;
  if (opts.progression === 'auto') {
    // Get scale notes using tonal.js
    const scaleName = `${keyInfo.key} ${keyInfo.scale}`;
    const scale = Scale.get(scaleName);

    if (!scale.notes || scale.notes.length === 0) {
      return null;
    }

    if (keyInfo.scale === 'major') {
      // I-V-vi-IV progression in detected key
      chordNames = [
        `${scale.notes[0]}M`,   // I
        `${scale.notes[4]}M`,   // V
        `${scale.notes[5]}m`,   // vi
        `${scale.notes[3]}M`,   // IV
      ];
    } else {
      // i-iv-v-i progression in minor key
      chordNames = [
        `${scale.notes[0]}m`,   // i
        `${scale.notes[3]}m`,   // iv
        `${scale.notes[4]}m`,   // v
        `${scale.notes[0]}m`,   // i
      ];
    }
  } else {
    chordNames = opts.progression;
  }

  // Voice chords
  const chordVoicings = voiceChords(chordNames, '3');

  // Generate mini notation
  const chordNotation = chordVoicings
    .map(voicing => `[${voicing.join(',')}]`)
    .join(' ');

  // Create Strudel pattern code
  const pattern = `note("<${chordNotation}>")
  .s("${opts.instrument}")
  .release(0.5)
  .gain(0.6)`;

  return pattern;
}
