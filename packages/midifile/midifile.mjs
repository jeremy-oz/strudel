import { Pattern, stack, TimeSpan, Fraction, Hap, silence, logger } from '@strudel/core';
import { loadMidiFile, clearParserCache } from './parser.mjs';
import { gmDrumToSample, isDrumTrackName, isDrumChannel } from './drums.mjs';
import { midiToNoteName, midiToFreq } from './notes.mjs';
import { getTrackSound } from './instruments.mjs';

const patternCache = new Map();
const midiDataCache = new Map();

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

    // lazy loading on first query
    if (!loadingPromise) {
      loadingPromise = loadMidiFile(url).then((midiData) => {
        midiDataCache.set(url, midiData);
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

  const trackMeta = tracks.map((track, idx) => ({
    index: idx,
    name: track.name,
    isDrum: isDrumTrack(track),
  }));

  const patterns = selectedTracks
    .filter((track) => track.notes.length > 0)
    .map((track) => {
      const idx = tracks.indexOf(track);
      return createTrackPattern(track, bpm, timeSignature, trackMeta[idx]);
    });

  if (patterns.length === 0) {
    return silence;
  }

  if (merge || patterns.length === 1) {
    return stack(...patterns);
  }

  return patterns;
}

// logarithmic velocity scaling: (velocity/127)^0.5
function scaleVelocityToGain(velocity, isDrum = false) {
  const normalizedVel = velocity > 1 ? velocity / 127 : velocity;
  let gain = Math.pow(normalizedVel, 0.5);
  gain = Math.max(gain, 0.15);
  if (isDrum) gain *= 0.6; // drums are naturally louder
  return gain;
}

function isDrumTrack(track) {
  if (isDrumChannel(track.channel)) return true;
  if (track.name && isDrumTrackName(track.name)) return true;
  return false;
}

function createTrackPattern(track, bpm, timeSignature, trackMeta = {}) {
  const [numerator, denominator] = timeSignature.timeSignature || [4, 4];
  const quarterNotesPerCycle = numerator * (4 / denominator);
  const secondsPerQuarter = 60 / bpm;
  const secondsPerCycle = secondsPerQuarter * quarterNotesPerCycle;

  const isDrum = trackMeta.isDrum !== undefined ? trackMeta.isDrum : isDrumTrack(track);
  const suggestedSound = isDrum ? null : getTrackSound(track.name, track.instrument);

  // pre-compute haps sorted by start time
  const precomputedNotes = track.notes
    .map((note) => {
      const beginCycle = note.time / secondsPerCycle;
      const endCycle = (note.time + note.duration) / secondsPerCycle;

      let value;
      if (isDrum) {
        const sample = gmDrumToSample(note.midi);
        if (!sample) return null;

        value = {
          s: sample,
          gain: scaleVelocityToGain(note.velocity, true),
          midiNote: note.midi,
          midiVelocity: note.velocity,
          duration: note.duration,
        };
      } else {
        value = {
          note: note.midi,
          freq: midiToFreq(note.midi),
          noteName: midiToNoteName(note.midi),
          gain: scaleVelocityToGain(note.velocity, false),
          midiVelocity: note.velocity, // raw normalized velocity (0-1) for reference
          duration: note.duration,
        };

        if (suggestedSound) {
          value.sound = suggestedSound;
        }
      }

      if (track.channel !== undefined) value.channel = track.channel;
      if (track.instrument !== undefined) value.instrument = track.instrument;

      value._midiTrack = {
        index: trackMeta.index,
        name: trackMeta.name || track.name,
        isDrum,
      };

      return { beginCycle, endCycle, value };
    })
    .filter(Boolean)
    .sort((a, b) => a.beginCycle - b.beginCycle);

  const query = (state) => {
    const haps = [];
    const queryStart = state.span.begin.valueOf();
    const queryEnd = state.span.end.valueOf();

    // binary search for first intersecting note
    let startIdx = 0;
    let lo = 0;
    let hi = precomputedNotes.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (precomputedNotes[mid].endCycle < queryStart) {
        lo = mid + 1;
      } else {
        startIdx = mid;
        hi = mid - 1;
      }
    }

    for (let i = startIdx; i < precomputedNotes.length; i++) {
      const { beginCycle, endCycle, value } = precomputedNotes[i];

      if (beginCycle >= queryEnd) break;

      if (endCycle > queryStart && beginCycle < queryEnd) {
        const whole = new TimeSpan(Fraction(beginCycle), Fraction(endCycle));
        const intersection = whole.intersection(state.span);

        if (intersection) {
          haps.push(new Hap(whole, intersection, value));
        }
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
  const [numerator, denominator] = timeSignature.timeSignature || [4, 4];
  const quarterNotesPerCycle = numerator * (4 / denominator);
  const secondsPerQuarter = 60 / bpm;
  const secondsPerCycle = secondsPerQuarter * quarterNotesPerCycle;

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
    if (!ccName || changes.length === 0) return;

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
          haps.push(new Hap(whole, intersection, { [ccName]: change.value }));
        }
      }

      return haps;
    });

    result = result.set(ccPattern);
  });

  return result;
}

// analyze MIDI file for metadata and required samples
export async function analyzeMidi(url) {
  if (midiDataCache.has(url)) {
    return analyzeLoadedMidi(midiDataCache.get(url));
  }

  const midiData = await loadMidiFile(url);
  midiDataCache.set(url, midiData);
  return analyzeLoadedMidi(midiData);
}

function analyzeLoadedMidi(midiData) {
  const { bpm, timeSignature, tracks } = midiData;

  const samples = new Set();
  const sounds = new Set();
  let totalNotes = 0;
  let drumNotes = 0;
  let melodicNotes = 0;

  for (const track of tracks) {
    const isDrum = isDrumTrack(track);

    for (const note of track.notes) {
      totalNotes += 1;

      if (isDrum) {
        drumNotes += 1;
        const sample = gmDrumToSample(note.midi);
        if (sample) samples.add(sample);
      } else {
        melodicNotes += 1;
        const sound = getTrackSound(track.name, track.instrument);
        if (sound) sounds.add(sound);
      }
    }
  }

  const [numerator, denominator] = timeSignature.timeSignature || [4, 4];
  const quarterNotesPerCycle = numerator * (4 / denominator);
  const secondsPerQuarter = 60 / bpm;
  let maxTime = 0;
  for (const track of tracks) {
    for (const note of track.notes) {
      const endTime = note.time + note.duration;
      if (endTime > maxTime) maxTime = endTime;
    }
  }

  const totalCycles = Math.ceil(maxTime / (secondsPerQuarter * quarterNotesPerCycle));

  return {
    bpm,
    timeSignature: timeSignature.timeSignature || [4, 4],
    trackCount: tracks.length,
    totalNotes,
    drumNotes,
    melodicNotes,
    duration: maxTime,
    totalCycles,
    drumSamples: Array.from(samples),
    suggestedSounds: Array.from(sounds),
  };
}

// preload drum samples before playing to avoid skips
export async function preloadMidiSamples(url, superdough) {
  const analysis = await analyzeMidi(url);
  const { drumSamples } = analysis;

  if (drumSamples.length === 0) return analysis;

  if (!superdough) {
    logger('[midifile] preloadMidiSamples requires superdough module as second argument');
    return analysis;
  }

  const { getSound, loadBuffer, getAudioContext, getSampleBufferSource } = superdough;

  if (!getSound || !getAudioContext) {
    logger('[midifile] superdough missing required functions (getSound, getAudioContext)');
    return analysis;
  }

  try {
    const ac = getAudioContext();
    const loadPromises = [];

    for (const sampleName of drumSamples) {
      const sound = getSound(sampleName);
      if (sound && sound.data && sound.data.samples) {
        const bank = sound.data.samples;

        if (getSampleBufferSource) {
          const hapValue = { s: sampleName, n: 0 };
          loadPromises.push(
            getSampleBufferSource(hapValue, bank).catch((e) => {
              logger(`[midifile] Failed to preload ${sampleName}: ${e.message}`);
            }),
          );
        } else if (loadBuffer && Array.isArray(bank) && bank.length > 0) {
          const sampleUrl = bank[0];
          loadPromises.push(loadBuffer(sampleUrl, ac, sampleName, 0));
        }
      } else {
        logger(`[midifile] Sample "${sampleName}" not found - ensure samples are registered first`);
      }
    }

    if (loadPromises.length > 0) {
      await Promise.all(loadPromises);
    }
  } catch (e) {
    logger(`[midifile] Could not preload samples: ${e.message}`);
  }

  return analysis;
}

// async version that waits for MIDI to load
export async function midifileAsync(url, options = {}, superdough = null) {
  if (superdough) {
    await preloadMidiSamples(url, superdough);
  }

  const midiData = midiDataCache.get(url) || (await loadMidiFile(url));
  if (!midiDataCache.has(url)) {
    midiDataCache.set(url, midiData);
  }

  return createMidiPattern(midiData, options);
}

export function clearMidiCache() {
  patternCache.clear();
  midiDataCache.clear();
  clearParserCache();
}
