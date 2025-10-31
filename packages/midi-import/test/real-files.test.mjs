/**
 * Tests using real generated MIDI files
 * These tests verify the full pipeline with actual binary MIDI data
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'fs/promises';
import { parseMidiFile, convertTrackToPattern } from '../index.mjs';
import { isDrumTrack } from '../track-analyzer.mjs';
import { getBestInstrument } from '../instrument-mapper.mjs';
import { generateAllTestFiles } from './midi-generator.mjs';

// Generate test files before running tests
beforeAll(async () => {
  await generateAllTestFiles();
});

const mockSoundMap = {
  get: () => ({
    'gm_piano': {},
    'gm_acoustic_bass': {},
    'gm_clean_guitar': {},
    'gm_string_ensemble_1': {},
    'bd': {},
    'sd': {},
    'hh': {},
  }),
};

describe('Real MIDI Files: Piano', () => {
  it('should parse and convert piano.mid', async () => {
    const buffer = await readFile('./test/fixtures/piano.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);

    expect(parsed.tracks).toHaveLength(1);
    expect(parsed.tracks[0].trackName).toBe('Piano');
    expect(parsed.tracks[0].noteCount).toBe(8); // C major scale
    expect(parsed.tracks[0].program).toBe(0); // Acoustic Grand Piano

    const track = parsed.tracks[0];
    expect(isDrumTrack(track, track.channel, track.program)).toBe(false);

    const instrument = getBestInstrument(track, mockSoundMap);
    expect(instrument).toBe('gm_piano');

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
    });

    expect(pattern).toContain('note(');
    expect(pattern).toContain('.s(');
    expect(pattern).toContain('gm_piano');
    expect(pattern).toContain('// Type: Melodic');
  });
});

describe('Real MIDI Files: Drums', () => {
  it('should parse and convert drums.mid', async () => {
    const buffer = await readFile('./test/fixtures/drums.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);

    expect(parsed.tracks).toHaveLength(1);
    expect(parsed.tracks[0].trackName).toBe('Drums');
    expect(parsed.tracks[0].channel).toBe(10); // Drum channel

    const track = parsed.tracks[0];
    expect(isDrumTrack(track, track.channel, track.program)).toBe(true);

    const instrument = getBestInstrument(track, mockSoundMap);
    expect(instrument).toBe('bd'); // Default drum instrument

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
    });

    expect(pattern).toContain('note(');
    expect(pattern).toContain('.s(');
    expect(pattern).toContain('// Type: Drums');
  });
});

describe('Real MIDI Files: Multi-track', () => {
  it('should parse and convert multi-track.mid', async () => {
    const buffer = await readFile('./test/fixtures/multi-track.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);

    // Format 1 has tempo track + instrument tracks
    expect(parsed.tracks.length).toBeGreaterThanOrEqual(2);

    // Find piano track (program 0)
    const pianoTrack = parsed.tracks.find((t) => t.program === 0);
    expect(pianoTrack).toBeDefined();
    expect(pianoTrack.trackName).toBe('Piano');

    // Find bass track (program 32)
    const bassTrack = parsed.tracks.find((t) => t.program === 32);
    expect(bassTrack).toBeDefined();
    expect(bassTrack.trackName).toBe('Bass');

    // Convert piano track
    const pianoPattern = await convertTrackToPattern(pianoTrack, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
    });

    expect(pianoPattern).toContain('gm_piano');
    expect(pianoPattern).toContain('// Type: Melodic');

    // Convert bass track
    const bassPattern = await convertTrackToPattern(bassTrack, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
    });

    expect(bassPattern).toContain('// Type: Melodic');
    expect(bassPattern).toContain('Program 32');
  });
});

describe('Real MIDI Files: Instrument Showcase', () => {
  it('should parse and classify all instruments correctly', async () => {
    const buffer = await readFile('./test/fixtures/instruments.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);

    expect(parsed.tracks.length).toBeGreaterThanOrEqual(4);

    // Find and verify each instrument track
    const pianoTrack = parsed.tracks.find((t) => t.program === 0);
    expect(pianoTrack).toBeDefined();
    expect(getBestInstrument(pianoTrack, mockSoundMap)).toBe('gm_piano');

    const guitarTrack = parsed.tracks.find((t) => t.program === 27);
    expect(guitarTrack).toBeDefined();
    expect(isDrumTrack(guitarTrack, guitarTrack.channel, guitarTrack.program)).toBe(false);

    const stringsTrack = parsed.tracks.find((t) => t.program === 48);
    expect(stringsTrack).toBeDefined();
    expect(getBestInstrument(stringsTrack, mockSoundMap)).toBe('gm_string_ensemble_1');

    const drumTrack = parsed.tracks.find((t) => t.channel === 10);
    expect(drumTrack).toBeDefined();
    expect(isDrumTrack(drumTrack, drumTrack.channel, drumTrack.program)).toBe(true);
    expect(getBestInstrument(drumTrack, mockSoundMap)).toBe('bd');
  });
});

describe('Real MIDI Files: Full conversion workflow', () => {
  it('should convert piano.mid to valid Strudel code', async () => {
    const buffer = await readFile('./test/fixtures/piano.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);
    const track = parsed.tracks[0];

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
      compress: true,
    });

    // Verify it's valid-looking Strudel code
    expect(pattern).toMatch(/note\([^)]+\)/);
    expect(pattern).toMatch(/\.s\([^)]+\)/);
    expect(pattern).toContain('gm_piano');

    // Should have comments with metadata
    expect(pattern).toContain('// Track: Piano');
    expect(pattern).toContain('// Type: Melodic');
    expect(pattern).toContain('// Program 0');
  });

  it('should convert drums.mid to valid Strudel code', async () => {
    const buffer = await readFile('./test/fixtures/drums.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);
    const track = parsed.tracks[0];

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
      compress: true,
    });

    // Verify it's valid-looking Strudel code
    expect(pattern).toMatch(/note\([^)]+\)/);
    expect(pattern).toContain('// Type: Drums');
    expect(pattern).toContain('Channel 10');
  });

  it('should generate chords for piano.mid when enableChords is true', async () => {
    const buffer = await readFile('./test/fixtures/piano.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);
    const track = parsed.tracks[0];

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
      compress: true,
      enableChords: true,
      chordInstrument: 'gm_pad_1_new_age',
    });

    // Should contain chord generation code structure
    expect(pattern).toContain('const melody');
    expect(pattern).toContain('const chords');
    expect(pattern).toContain('stack(');
    expect(pattern).toContain('gm_pad_1_new_age');
  });

  it('should NOT generate chords for drums.mid even with enableChords', async () => {
    const buffer = await readFile('./test/fixtures/drums.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);
    const track = parsed.tracks[0];

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
      compress: true,
      enableChords: true, // Should be ignored for drums
    });

    // Should NOT contain chord structure (drums don't get chords)
    expect(pattern).not.toContain('const melody');
    expect(pattern).not.toContain('const chords');
    expect(pattern).not.toContain('stack(');
  });

  it('should use custom chord instrument', async () => {
    const buffer = await readFile('./test/fixtures/piano.mid');
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    const parsed = await parseMidiFile(arrayBuffer);
    const track = parsed.tracks[0];

    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: parsed.division,
      tempo: parsed.tempo,
      enableChords: true,
      chordInstrument: 'gm_string_ensemble_1',
    });

    if (pattern.includes('const chords')) {
      expect(pattern).toContain('gm_string_ensemble_1');
    }
  });
});
