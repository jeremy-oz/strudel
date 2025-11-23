import { midiToNoteName } from './notes.mjs';

/**
 * Process a single track's events into notes and control changes
 * (from @tonejs/midi's Track constructor)
 */
export function processTrack(trackEvents, trackIndex, ticksToSeconds) {
  // Get track name
  const nameEvent = trackEvents.find((e) => e.type === 'trackName');
  const trackName = nameEvent ? nameEvent.text : '';

  // Get channel (from first noteOn event, like @tonejs/midi)
  let channel = 0;

  // Get instrument (from first programChange)
  let instrument = null;
  const programChange = trackEvents.find((e) => e.type === 'programChange');
  if (programChange) {
    instrument = { number: programChange.programNumber };
  }

  // Process notes (like Track constructor)
  // Note: noteOn with velocity 0 is treated as noteOff
  const noteOns = trackEvents.filter((event) => event.type === 'noteOn' && event.velocity > 0).slice();
  const noteOffs = trackEvents
    .filter((event) => event.type === 'noteOff' || (event.type === 'noteOn' && event.velocity === 0))
    .slice();

  const notes = [];
  while (noteOns.length) {
    const currentNote = noteOns.shift();

    // Set channel based on note (like @tonejs/midi)
    if (channel === 0) {
      channel = currentNote.channel;
    }

    // Find corresponding noteOff (like @tonejs/midi)
    const offIndex = noteOffs.findIndex(
      (note) => note.noteNumber === currentNote.noteNumber && note.absoluteTime >= currentNote.absoluteTime,
    );

    if (offIndex !== -1) {
      const noteOff = noteOffs.splice(offIndex, 1)[0];
      const ticks = currentNote.absoluteTime;
      const durationTicks = noteOff.absoluteTime - currentNote.absoluteTime;
      const time = ticksToSeconds(ticks);
      const duration = ticksToSeconds(ticks + durationTicks) - time;

      notes.push({
        midi: currentNote.noteNumber,
        name: midiToNoteName(currentNote.noteNumber),
        time,
        duration,
        velocity: currentNote.velocity / 127, // Normalize like @tonejs/midi
        ticks,
        durationTicks,
      });
    }
  }

  // Sort notes by ticks
  notes.sort((a, b) => a.ticks - b.ticks);

  // Process control changes (like Track constructor)
  const controlChanges = {};
  const ccEvents = trackEvents.filter((event) => event.type === 'controller');
  ccEvents.forEach((event) => {
    const cc = event.controllerType;
    if (!controlChanges[cc]) {
      controlChanges[cc] = [];
    }
    const ticks = event.absoluteTime;
    const time = ticksToSeconds(ticks);
    controlChanges[cc].push({
      number: cc,
      value: event.value / 127, // Normalize like @tonejs/midi
      time,
      ticks,
    });
  });

  // Calculate track duration (like Track.duration getter)
  let trackDuration = 0;
  if (notes.length > 0) {
    trackDuration = Math.max(...notes.map((n) => n.time + n.duration));
  }

  return {
    name: trackName || `Track ${trackIndex + 1}`,
    channel: channel !== 0 ? channel : undefined,
    instrument: instrument,
    notes,
    controlChanges,
    length: trackDuration,
  };
}
