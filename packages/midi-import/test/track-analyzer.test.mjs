import { describe, it, expect } from 'vitest';
import { isDrumTrack, extractProgramChange, extractMidiChannel, enrichTrackMetadata } from '../track-analyzer.mjs';

describe('isDrumTrack', () => {
  it('channel 10 is always drums', () => {
    const track = { trackName: 'Melody', pitchRange: { min: 60, max: 72 } };
    expect(isDrumTrack(track, 10, null)).toBe(true);
  });

  it('drum keywords detect drums', () => {
    const track = { trackName: 'Drum Kit', pitchRange: { min: 60, max: 72 } };
    expect(isDrumTrack(track, 1, null)).toBe(true);
  });

  it('narrow pitch range in drum zone detects drums', () => {
    const track = { trackName: 'Track', pitchRange: { min: 36, max: 50 } };
    expect(isDrumTrack(track, 1, null)).toBe(true);
  });

  it('wide melodic range is not drums', () => {
    const track = { trackName: 'Strings', pitchRange: { min: 40, max: 80 } };
    expect(isDrumTrack(track, 1, 48)).toBe(false);
  });
});

describe('extractProgramChange', () => {
  it('returns most frequent program number', () => {
    const events = [
      { type: 'programChange', programNumber: 0 },
      { type: 'programChange', programNumber: 48 },
      { type: 'programChange', programNumber: 0 },
      { type: 'noteOn', noteNumber: 60 }
    ];
    expect(extractProgramChange(events)).toBe(0);
  });

  it('returns null when no program changes', () => {
    const events = [
      { type: 'noteOn', noteNumber: 60 },
      { type: 'noteOff', noteNumber: 60 }
    ];
    expect(extractProgramChange(events)).toBe(null);
  });
});

describe('extractMidiChannel', () => {
  it('returns most frequent channel (1-16)', () => {
    const events = [
      { type: 'noteOn', noteNumber: 60, channel: 0 },
      { type: 'noteOn', noteNumber: 62, channel: 9 },
      { type: 'noteOn', noteNumber: 64, channel: 0 },
      { type: 'noteOff', noteNumber: 60, channel: 0 }
    ];
    expect(extractMidiChannel(events)).toBe(1); // channel 0 is most frequent, converts to 1
  });

  it('returns null when no channel info', () => {
    const events = [
      { type: 'programChange', programNumber: 0 }
    ];
    expect(extractMidiChannel(events)).toBe(null);
  });
});

describe('enrichTrackMetadata', () => {
  it('adds program and channel to track', () => {
    const track = { trackName: 'Piano', noteCount: 10 };
    const events = [
      { type: 'programChange', programNumber: 0 },
      { type: 'noteOn', noteNumber: 60, channel: 0 }
    ];
    const enriched = enrichTrackMetadata(track, events);
    expect(enriched.program).toBe(0);
    expect(enriched.channel).toBe(1);
  });

  it('handles missing metadata gracefully', () => {
    const track = { trackName: 'Empty' };
    const events = [];
    const enriched = enrichTrackMetadata(track, events);
    expect(enriched.program).toBe(null);
    expect(enriched.channel).toBe(null);
  });
});
