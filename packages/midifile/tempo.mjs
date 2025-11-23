/**
 * Binary search for finding tempo/time signature events
 * (from @tonejs/midi's BinarySearch.ts)
 */
export function binarySearch(array, value, prop = 'ticks') {
  let beginning = 0;
  const len = array.length;
  let end = len;
  if (len > 0 && array[len - 1][prop] <= value) {
    return len - 1;
  }
  while (beginning < end) {
    let midPoint = Math.floor(beginning + (end - beginning) / 2);
    const event = array[midPoint];
    const nextEvent = array[midPoint + 1];
    if (event[prop] === value) {
      // choose the last one that has the same value
      for (let i = midPoint; i < array.length; i++) {
        const testEvent = array[i];
        if (testEvent[prop] === value) {
          midPoint = i;
        }
      }
      return midPoint;
    } else if (event[prop] < value && nextEvent && nextEvent[prop] > value) {
      return midPoint;
    } else if (event[prop] > value) {
      end = midPoint;
    } else if (event[prop] < value) {
      beginning = midPoint + 1;
    }
  }
  return -1;
}

/**
 * Build and update tempo map from MIDI events
 * (from @tonejs/midi's Header.update())
 */
export function buildTempoMap(tracks, ppq) {
  // Collect tempo events from all tracks
  const tempos = [];
  tracks.forEach((track) => {
    track.forEach((event) => {
      if (event.meta && event.type === 'setTempo') {
        tempos.push({
          bpm: 60000000 / event.microsecondsPerBeat,
          ticks: event.absoluteTime,
        });
      }
    });
  });

  // Sort by ticks
  tempos.sort((a, b) => a.ticks - b.ticks);

  // Ensure we have a tempo at tick 0
  if (tempos.length === 0 || tempos[0].ticks > 0) {
    tempos.unshift({ bpm: 120, ticks: 0 });
  }

  // Update tempo times (like Header.update())
  let currentTime = 0;
  let lastEventBeats = 0;
  tempos.forEach((event, index) => {
    const lastBPM = index > 0 ? tempos[index - 1].bpm : tempos[0].bpm;
    const beats = event.ticks / ppq - lastEventBeats;
    const elapsedSeconds = (60 / lastBPM) * beats;
    event.time = elapsedSeconds + currentTime;
    currentTime = event.time;
    lastEventBeats += beats;
  });

  return tempos;
}

/**
 * Convert ticks to seconds using tempo map
 * (from @tonejs/midi's Header.ticksToSeconds())
 */
export function createTicksToSeconds(tempos, ppq) {
  return (ticks) => {
    const index = binarySearch(tempos, ticks);
    if (index !== -1) {
      const tempo = tempos[index];
      const tempoTime = tempo.time;
      const elapsedBeats = (ticks - tempo.ticks) / ppq;
      return tempoTime + (60 / tempo.bpm) * elapsedBeats;
    } else {
      // Assume 120 BPM
      const beats = ticks / ppq;
      return (60 / 120) * beats;
    }
  };
}

