import { parseMidi } from 'midi-file';
import { buildTempoMap, createTicksToSeconds } from './tempo.mjs';
import { splitTracksByChannelProgram } from './track-splitter.mjs';
import { processTrack } from './track-processor.mjs';

const midiCache = new Map();
const loadCache = new Map();

export async function loadMidiFile(url) {
  if (midiCache.has(url)) {
    return midiCache.get(url);
  }

  if (loadCache.has(url)) {
    return loadCache.get(url);
  }

  const promise = (async () => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load MIDI file: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const midiData = parseMidi(new Uint8Array(arrayBuffer));

    const parsed = processMidiData(midiData);
    midiCache.set(url, parsed);
    return parsed;
  })();

  loadCache.set(url, promise);
  return promise;
}

function processMidiData(midiData) {
  const { header, tracks } = midiData;
  const ppq = header.ticksPerBeat || 480;

  // Add absolute times to each track (like @tonejs/midi does)
  tracks.forEach((track) => {
    let currentTicks = 0;
    track.forEach((event) => {
      currentTicks += event.deltaTime;
      event.absoluteTime = currentTicks;
    });
  });

  // Split tracks by channel/program (like @tonejs/midi's splitTracks)
  const splitTracks = splitTracksByChannelProgram(tracks);

  // Build tempo map
  const tempos = buildTempoMap(splitTracks, ppq);

  // Get time signature
  let firstTimeSignature = null;
  splitTracks.forEach((track) => {
    track.forEach((event) => {
      if (event.meta && event.type === 'timeSignature' && !firstTimeSignature) {
        firstTimeSignature = {
          timeSignature: [event.numerator, event.denominator],
        };
      }
    });
  });

  // Create tick-to-seconds converter
  const ticksToSeconds = createTicksToSeconds(tempos, ppq);

  // Process tracks
  const processedTracks = splitTracks.map((trackEvents, trackIndex) => {
    return processTrack(trackEvents, trackIndex, ticksToSeconds);
  });

  // Remove empty first track if format 1 (like @tonejs/midi does)
  if (header.format === 1 && processedTracks[0] && processedTracks[0].notes.length === 0) {
    processedTracks.shift();
  }

  // Calculate duration
  const duration = Math.max(...processedTracks.map((t) => t.length), 0);

  return {
    bpm: tempos[0]?.bpm || 120,
    timeSignature: firstTimeSignature || { timeSignature: [4, 4] },
    ppq,
    tracks: processedTracks,
    duration,
  };
}

export function clearParserCache() {
  midiCache.clear();
  loadCache.clear();
}
