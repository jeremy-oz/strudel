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

  // Priority 3: If track has a program change (melodic instrument), NOT drums
  // (unless channel 10 or drum keyword, which we already checked)
  if (program !== null && program !== undefined) return false;

  // Priority 4: Pitch range heuristic (only apply if no program defined)
  const { min, max } = track.pitchRange;
  const range = max - min;
  if (range < 20 && min >= 30 && max <= 85) return true;

  // Priority 5: Note repetition pattern (optional, advanced)
  // ... analyze if many notes repeat at exact same pitches

  return false; // Default: not drums
}

// Helper function
function findMostFrequent(arr) {
  const counts = {};
  let maxCount = 0;
  let mostFrequent = arr[0];

  arr.forEach(val => {
    counts[val] = (counts[val] || 0) + 1;
    if (counts[val] > maxCount) {
      maxCount = counts[val];
      mostFrequent = val;
    }
  });

  return mostFrequent;
}

/**
 * Extract primary MIDI program change from track events
 * @param {Array} events - Raw MIDI events from track
 * @returns {number|null} Most frequent program number, or null
 */
export function extractProgramChange(events) {
  const programs = events
    .filter(e => e.type === 'programChange')
    .map(e => e.programNumber);

  return programs.length > 0 ? findMostFrequent(programs) : null;
}

/**
 * Extract primary MIDI channel from note events
 * @param {Array} events - Raw MIDI events from track
 * @returns {number|null} Most frequent channel (1-16), or null
 */
export function extractMidiChannel(events) {
  const channels = events
    .filter(e => e.type === 'noteOn' && e.channel !== undefined)
    .map(e => e.channel + 1); // Convert 0-15 to 1-16

  return channels.length > 0 ? findMostFrequent(channels) : null;
}

/**
 * Enrich track object with program and channel metadata
 * @param {Object} track - Track from extractTracks()
 * @param {Array} rawEvents - Original MIDI events
 * @returns {Object} Track with added {program, channel} properties
 */
export function enrichTrackMetadata(track, rawEvents) {
  track.program = extractProgramChange(rawEvents);
  track.channel = extractMidiChannel(rawEvents);
  return track;
}
