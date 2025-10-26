/*
 * Track Analyzer
 * Analyzes MIDI tracks to extract metadata and classify track types (drum vs melodic)
 */

/**
 * Detect if track is drums based on multiple heuristics
 * @param {Object} track - Track object from extractTracks()
 * @param {number} channel - Primary MIDI channel (1-16, null if unknown)
 * @param {number} program - Primary program change (0-127, null if none)
 * @returns {boolean} True if track is drums
 */
export function isDrumTrack(track, channel = null, program = null) {
  // Priority 1: Channel 10 is always drums
  if (channel === 10) return true;

  // Priority 2: Explicit drum keywords
  const name = track.trackName.toLowerCase();
  const drumKeywords = ['drum', 'perc', 'kick', 'snare', 'hihat', 'cymbal', 'tom'];
  if (drumKeywords.some(kw => name.includes(kw))) return true;

  // Priority 3: Pitch range heuristic
  const { min, max } = track.pitchRange;
  const range = max - min;
  if (range < 20 && min >= 30 && max <= 85) return true;

  // Priority 4: Note repetition pattern (optional, advanced)
  // ... analyze if many notes repeat at exact same pitches

  return false; // Default: not drums
}
