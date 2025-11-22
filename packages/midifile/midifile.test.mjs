import { describe, it, expect } from 'vitest';
import { gmDrumToSample, isDrumTrackName, isDrumChannel } from './drums.mjs';
import { midiToNoteName, noteNameToMidi, midiToFreq } from './notes.mjs';
import { gmProgramToSound, getTrackSound } from './instruments.mjs';
import { parseTrackSelector, matchesTrackSelector } from './track.mjs';

describe('drums', () => {
  it('maps standard GM drum notes', () => {
    // GM standard: note 36 = kick, 38 = snare, 42 = closed hat, 46 = open hat
    expect(gmDrumToSample(36)).toBe('bd');
    expect(gmDrumToSample(38)).toBe('sd');
    expect(gmDrumToSample(42)).toBe('hh');
    expect(gmDrumToSample(46)).toBe('oh');
  });

  it('returns null for non-drum notes', () => {
    expect(gmDrumToSample(0)).toBe(null);
    expect(gmDrumToSample(34)).toBe(null); // below drum range
  });

  it('identifies drum tracks', () => {
    expect(isDrumChannel(9)).toBe(true); // GM drum channel
    expect(isDrumChannel(0)).toBe(false);
    expect(isDrumTrackName('Drums')).toBe(true);
    expect(isDrumTrackName('Piano')).toBe(false);
  });
});

describe('notes', () => {
  it('converts MIDI to note names', () => {
    expect(midiToNoteName(60)).toBe('c4'); // middle C
    expect(midiToNoteName(69)).toBe('a4'); // A440
    expect(midiToNoteName(61)).toBe('c#4');
    expect(midiToNoteName(61, { flats: true })).toBe('db4');
  });

  it('converts note names to MIDI', () => {
    expect(noteNameToMidi('c4')).toBe(60);
    expect(noteNameToMidi('a4')).toBe(69);
    expect(noteNameToMidi('c#4')).toBe(61);
    expect(noteNameToMidi('db4')).toBe(61);
  });

  it('converts MIDI to frequency', () => {
    expect(midiToFreq(69)).toBeCloseTo(440); // A440
  });
});

describe('instruments', () => {
  it('maps GM programs to sounds', () => {
    expect(gmProgramToSound(0)).toBe('piano'); // program 0-7 = piano
    expect(gmProgramToSound(32)).toBe('sine'); // program 32-39 = bass
    expect(gmProgramToSound(56)).toBe('square'); // program 56-63 = brass
  });

  it('uses track name when available', () => {
    expect(getTrackSound('Bass Line', 0)).toBe('sine'); // name wins over piano program
    expect(getTrackSound('Track 1', 0)).toBe('piano'); // falls back to program
  });
});

describe('track selector', () => {
  it('parses selectors', () => {
    expect(parseTrackSelector(0).type).toBe('index');
    expect(parseTrackSelector('drums').type).toBe('drums');
    expect(parseTrackSelector('drums:1').index).toBe(1);
    expect(parseTrackSelector('bass').name).toBe('bass');
  });

  it('filters tracks', () => {
    const drumTrack = { index: 0, name: 'Drums', isDrum: true };
    const bassTrack = { index: 1, name: 'Bass', isDrum: false };

    expect(matchesTrackSelector(drumTrack, parseTrackSelector(0))).toBe(true);
    expect(matchesTrackSelector(drumTrack, parseTrackSelector('drums'))).toBe(true);
    expect(matchesTrackSelector(bassTrack, parseTrackSelector('drums'))).toBe(false);
    expect(matchesTrackSelector(bassTrack, parseTrackSelector('bass'))).toBe(true);
  });
});
