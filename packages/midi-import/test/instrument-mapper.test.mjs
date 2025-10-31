import { describe, it, expect } from 'vitest';
import {
  getInstrumentByProgram,
  mapDrumNote,
  searchInAvailableSounds,
  mapMelodicInstrument,
  getBestInstrument
} from '../instrument-mapper.mjs';

describe('getInstrumentByProgram', () => {
  it('returns correct GM instrument for valid program', () => {
    expect(getInstrumentByProgram(0)).toBe('gm_piano');
    expect(getInstrumentByProgram(4)).toBe('gm_epiano1');
    expect(getInstrumentByProgram(56)).toBe('gm_trumpet');
  });

  it('returns sawtooth fallback for unmapped program', () => {
    expect(getInstrumentByProgram(999)).toBe('sawtooth');
  });
});

describe('mapDrumNote', () => {
  it('maps common drum notes correctly', () => {
    expect(mapDrumNote(35)).toBe('bd');  // Acoustic Bass Drum
    expect(mapDrumNote(36)).toBe('bd');  // Bass Drum 1
    expect(mapDrumNote(38)).toBe('sd');  // Acoustic Snare
    expect(mapDrumNote(42)).toBe('hh');  // Closed Hi-Hat
    expect(mapDrumNote(46)).toBe('oh');  // Open Hi-Hat
    expect(mapDrumNote(49)).toBe('cy');  // Crash Cymbal
  });

  it('returns perc fallback for unmapped notes', () => {
    expect(mapDrumNote(10)).toBe('perc');
    expect(mapDrumNote(100)).toBe('perc');
  });
});

describe('searchInAvailableSounds', () => {
  const mockSoundMap = {
    get: () => ({ 'gm_piano': {}, 'gm_epiano1': {}, 'bd': {}, 'bass': {}, 'electric_guitar_clean': {} })
  };

  it('finds exact match', () => {
    expect(searchInAvailableSounds('gm_piano', mockSoundMap)).toBe('gm_piano');
    expect(searchInAvailableSounds('bd', mockSoundMap)).toBe('bd');
  });

  it('finds substring match', () => {
    expect(searchInAvailableSounds('piano', mockSoundMap)).toBe('gm_piano');
    expect(searchInAvailableSounds('epiano', mockSoundMap)).toBe('gm_epiano1');
  });

  it('finds word-by-word match', () => {
    expect(searchInAvailableSounds('Electric Guitar', mockSoundMap)).toBe('electric_guitar_clean');
  });

  it('returns null when no match found', () => {
    expect(searchInAvailableSounds('violin', mockSoundMap)).toBe(null);
    expect(searchInAvailableSounds('', mockSoundMap)).toBe(null);
  });
});

describe('mapMelodicInstrument', () => {
  const mockSoundMap = {
    get: () => ({ 'gm_piano': {}, 'gm_epiano1': {}, 'bass': {} })
  };

  it('prefers program over track name', () => {
    const result = mapMelodicInstrument('Strings', 0, mockSoundMap);
    expect(result).toBe('gm_piano');
  });

  it('uses search when no program', () => {
    const result = mapMelodicInstrument('epiano', null, mockSoundMap);
    expect(result).toBe('gm_epiano1');
  });

  it('uses pitch range fallback when no program and no match', () => {
    expect(mapMelodicInstrument('Unknown', null, mockSoundMap, { min: 30, max: 50 })).toBe('bass');
    expect(mapMelodicInstrument('Unknown', null, mockSoundMap, { min: 60, max: 72 })).toBe('sawtooth');
    expect(mapMelodicInstrument('Unknown', null, mockSoundMap, { min: 80, max: 95 })).toBe('square');
  });
});

describe('getBestInstrument', () => {
  const mockSoundMap = {
    get: () => ({ 'gm_piano': {}, 'gm_epiano1': {}, 'bd': {}, 'bass': {} })
  };

  it('prefers program over track name', () => {
    const track = { trackName: 'Strings', program: 0, channel: 1, pitchRange: { min: 48, max: 72 } };
    expect(getBestInstrument(track, mockSoundMap)).toBe('gm_piano');
  });

  it('uses search when no program', () => {
    const track = { trackName: 'epiano', program: null, channel: 1, pitchRange: { min: 48, max: 72 } };
    expect(getBestInstrument(track, mockSoundMap)).toBe('gm_epiano1');
  });

  it('handles drum track', () => {
    const track = { trackName: 'Drums', program: null, channel: 10, pitchRange: { min: 36, max: 50 } };
    expect(getBestInstrument(track, mockSoundMap)).toBe('bd');
  });
});
