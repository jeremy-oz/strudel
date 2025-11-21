import { Pattern, stack, TimeSpan, Fraction, Hap, silence } from '@strudel/core';
import { loadMidiFile } from './parser.mjs';

const patternCache = new Map();

export function midifile(url, options = {}) {
  const cacheKey = `${url}:${JSON.stringify(options)}`;

  if (patternCache.has(cacheKey)) {
    return patternCache.get(cacheKey);
  }

  let midiPattern = null;
  let loadingPromise = null;

  const query = (state) => {
    if (midiPattern) {
      return midiPattern.query(state);
    }

    if (!loadingPromise) {
      loadingPromise = loadMidiFile(url).then((midiData) => {
        midiPattern = createMidiPattern(midiData, options);
        return midiPattern;
      });
    }

    return [];
  };

  const pattern = new Pattern(query);
  patternCache.set(cacheKey, pattern);

  return pattern;
}

function createMidiPattern(midiData, options = {}) {
  const { bpm, timeSignature, tracks } = midiData;
  const { track: trackIndex, merge = true } = options;

  let selectedTracks = tracks;
  if (trackIndex !== undefined) {
    if (trackIndex < 0 || trackIndex >= tracks.length) {
      throw new Error(`Track index ${trackIndex} out of range (0-${tracks.length - 1})`);
    }
    selectedTracks = [tracks[trackIndex]];
  }

  const patterns = selectedTracks
    .filter((track) => track.notes.length > 0)
    .map((track) => createTrackPattern(track, bpm, timeSignature));

  if (patterns.length === 0) {
    return silence;
  }

  if (merge || patterns.length === 1) {
    return stack(...patterns);
  }

  return patterns;
}

function createTrackPattern(track, bpm, timeSignature) {
  const beatsPerCycle = timeSignature.timeSignature?.[0] || 4;
  const secondsPerBeat = 60 / bpm;
  const secondsPerCycle = secondsPerBeat * beatsPerCycle;

  const query = (state) => {
    const haps = [];

    for (const note of track.notes) {
      const beginCycle = Fraction(note.time / secondsPerCycle);
      const endCycle = Fraction((note.time + note.duration) / secondsPerCycle);

      const whole = new TimeSpan(beginCycle, endCycle);

      const stateSpan = state.span;
      const intersection = whole.intersection(stateSpan);

      if (intersection) {
        const value = {
          note: note.midi,
          freq: midiToFreq(note.midi),
          gain: note.velocity,
          velocity: note.velocity,
          duration: note.duration,
        };

        if (track.channel !== undefined) {
          value.channel = track.channel;
        }

        if (track.instrument !== undefined) {
          value.instrument = track.instrument;
        }

        haps.push(new Hap(whole, intersection, value));
      }
    }

    return haps;
  };

  const pattern = new Pattern(query);

  if (Object.keys(track.controlChanges).length > 0) {
    return applyControlChanges(pattern, track.controlChanges, bpm, timeSignature);
  }

  return pattern;
}

function applyControlChanges(pattern, controlChanges, bpm, timeSignature) {
  const beatsPerCycle = timeSignature.timeSignature?.[0] || 4;
  const secondsPerBeat = 60 / bpm;
  const secondsPerCycle = secondsPerBeat * beatsPerCycle;

  const ccMappings = {
    1: 'vibrato',
    7: 'gain',
    10: 'pan',
    12: 'delay',
    13: 'delaytime',
    71: 'resonance',
    74: 'cutoff',
    91: 'reverb',
    92: 'tremolo',
    93: 'chorus',
    94: 'delayfeedback',
    95: 'distort',
  };

  let result = pattern;

  Object.entries(controlChanges).forEach(([ccNum, changes]) => {
    const ccName = ccMappings[parseInt(ccNum)];
    if (!ccName || changes.length === 0) {
      return;
    }

    const ccPattern = new Pattern((state) => {
      const haps = [];

      for (let i = 0; i < changes.length; i++) {
        const change = changes[i];
        const nextChange = changes[i + 1];

        const beginCycle = Fraction(change.time / secondsPerCycle);
        const endCycle = nextChange ? Fraction(nextChange.time / secondsPerCycle) : state.span.end;

        const whole = new TimeSpan(beginCycle, endCycle);
        const intersection = whole.intersection(state.span);

        if (intersection) {
          const normalizedValue = change.value / 127;
          haps.push(new Hap(whole, intersection, { [ccName]: normalizedValue }));
        }
      }

      return haps;
    });

    result = result.set(ccPattern);
  });

  return result;
}

function midiToFreq(midi) {
  return Math.pow(2, (midi - 69) / 12) * 440;
}
