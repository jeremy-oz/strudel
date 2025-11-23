/**
 * Split tracks by channel/program
 * (from @tonejs/midi's splitTracks function)
 * Ensures each resulting track corresponds to at most one channel and at most one instrument.
 */
export function splitTracksByChannelProgram(tracks) {
  const newTracks = [];

  for (let i = 0; i < tracks.length; i++) {
    const defaultTrack = newTracks.length;
    const trackMap = new Map();
    const currentProgram = Array(16).fill(0);

    for (const event of tracks[i]) {
      let targetTrack = defaultTrack;

      const channel = event.channel;
      if (channel !== undefined) {
        if (event.type === 'programChange') {
          currentProgram[channel] = event.programNumber;
        }

        const program = currentProgram[channel];
        const trackKey = `${program} ${channel}`;

        if (trackMap.has(trackKey)) {
          targetTrack = trackMap.get(trackKey);
        } else {
          targetTrack = defaultTrack + trackMap.size;
          trackMap.set(trackKey, targetTrack);
        }
      }

      if (!newTracks[targetTrack]) {
        newTracks.push([]);
      }

      newTracks[targetTrack].push(event);
    }
  }

  return newTracks;
}
