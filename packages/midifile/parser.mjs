import { Midi } from '@tonejs/midi';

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
    const midi = new Midi(arrayBuffer);

    const parsed = parseMidi(midi);
    midiCache.set(url, parsed);
    return parsed;
  })();

  loadCache.set(url, promise);
  return promise;
}

function parseMidi(midi) {
  const bpm = midi.header.tempos[0]?.bpm || 120;
  const timeSignature = midi.header.timeSignatures[0] || { timeSignature: [4, 4] };
  const ppq = midi.header.ppq;

  const tracks = midi.tracks.map((track, trackIndex) => {
    const notes = track.notes.map((note) => ({
      midi: note.midi,
      name: note.name,
      time: note.time,
      duration: note.duration,
      velocity: note.velocity,
      ticks: note.ticks,
      durationTicks: note.durationTicks,
    }));

    const controlChanges = {};
    Object.entries(track.controlChanges).forEach(([cc, changes]) => {
      if (changes && changes.length > 0) {
        controlChanges[cc] = changes.map((change) => ({
          number: change.number,
          value: change.value,
          time: change.time,
          ticks: change.ticks,
        }));
      }
    });

    return {
      name: track.name || `Track ${trackIndex + 1}`,
      channel: track.channel,
      instrument: track.instrument?.name || track.instrument?.number,
      notes,
      controlChanges,
      length: track.duration,
    };
  });

  return {
    bpm,
    timeSignature,
    ppq,
    tracks,
    duration: midi.duration,
  };
}

export function clearMidiCache() {
  midiCache.clear();
  loadCache.clear();
}
