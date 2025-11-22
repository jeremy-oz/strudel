import { noteToMidi as coreNoteToMidi, midiToFreq, freqToMidi } from '@strudel/core';

// re-export core utilities
export { midiToFreq, freqToMidi };

// lowercase note names for pattern compatibility
const NOTE_NAMES_SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const NOTE_NAMES_FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];

// MIDI to lowercase note name (core's midi2note uses uppercase)
export function midiToNoteName(noteNum, options = {}) {
  const { flats = false } = options;
  const noteNames = flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  return `${noteNames[noteNum % 12]}${Math.floor(noteNum / 12) - 1}`;
}

// wrapper for core's noteToMidi with null-safety
export function noteNameToMidi(noteName) {
  if (!noteName || typeof noteName !== 'string') return null;
  try {
    return coreNoteToMidi(noteName);
  } catch {
    return null;
  }
}

export const getPitchClass = (noteNum) => noteNum % 12;
export const getOctave = (noteNum) => Math.floor(noteNum / 12) - 1;
