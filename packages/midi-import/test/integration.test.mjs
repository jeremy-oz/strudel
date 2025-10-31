import { describe, it, expect, vi, beforeAll } from 'vitest';
import {
  parseMidiFile,
  isValidMidiFile,
  extractTracks,
  convertTrackToPattern,
  noteNumberToName,
} from '../index.mjs';
import { isDrumTrack } from '../track-analyzer.mjs';
import { getBestInstrument } from '../instrument-mapper.mjs';

// Mock superdough for tests
beforeAll(() => {
  vi.mock('superdough', () => ({
    soundMap: {
      get: () => ({
        'gm_piano': {},
        'gm_epiano1': {},
        'bd': {},
        'sd': {},
        'hh': {},
        'bass': {},
        'sawtooth': {},
      })
    }
  }));
});

describe('Integration: Full MIDI import workflow', () => {
  it('should handle complete workflow for simple MIDI data', async () => {
    // Create minimal valid MIDI file structure with proper event format
    const midiData = {
      format: 0,
      division: 480,
      tracks: [
        [
          { type: 'trackName', text: 'Piano', deltaTime: 0 },
          { type: 'noteOn', noteNumber: 60, velocity: 100, deltaTime: 0, channel: 0 },
          { type: 'noteOff', noteNumber: 60, velocity: 0, deltaTime: 480, channel: 0 },
          { type: 'noteOn', noteNumber: 62, velocity: 100, deltaTime: 0, channel: 0 },
          { type: 'noteOff', noteNumber: 62, velocity: 0, deltaTime: 480, channel: 0 },
        ],
      ],
    };

    // Extract tracks
    const tracks = extractTracks(midiData);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].noteCount).toBe(2);

    // Convert to pattern (now async)
    const patternCode = await convertTrackToPattern(tracks[0]);
    expect(patternCode).toBeDefined();
    expect(typeof patternCode).toBe('string');
    expect(patternCode).toContain('note');
  });

  it('should handle multi-track MIDI files', async () => {
    const midiData = {
      format: 1,
      division: 480,
      tracks: [
        [
          { type: 'trackName', text: 'Track 1', deltaTime: 0 },
          { type: 'noteOn', noteNumber: 60, velocity: 100, deltaTime: 0, channel: 0 },
        ],
        [
          { type: 'trackName', text: 'Track 2', deltaTime: 0 },
          { type: 'noteOn', noteNumber: 64, velocity: 100, deltaTime: 0, channel: 0 },
        ],
        [
          { type: 'trackName', text: 'Track 3', deltaTime: 0 },
          { type: 'noteOn', noteNumber: 67, velocity: 100, deltaTime: 0, channel: 0 },
        ],
      ],
    };

    const tracks = extractTracks(midiData);
    expect(tracks).toHaveLength(3);

    // Convert selected tracks (0 and 2) - now async
    const code1 = await convertTrackToPattern(tracks[0]);
    const code2 = await convertTrackToPattern(tracks[2]);

    expect(code1).toContain('c4');
    expect(code2).toContain('g4');
  });

  it('should handle empty tracks gracefully', async () => {
    const midiData = {
      format: 0,
      division: 480,
      tracks: [[{ type: 'trackName', text: 'Empty', deltaTime: 0 }]],
    };

    const tracks = extractTracks(midiData);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].noteCount).toBe(0);

    const code = await convertTrackToPattern(tracks[0]);
    expect(code).toBe('// Empty track');
  });

  it('should handle conversion options', async () => {
    const track = {
      trackNumber: 0,
      trackName: 'Test Track',
      noteCount: 2,
      program: null,
      channel: null,
      pitchRange: { min: 60, max: 62 },
      events: [
        { type: 'noteOn', noteNumber: 60, velocity: 100, absoluteTime: 0, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 62, velocity: 80, absoluteTime: 480, deltaTime: 480 },
      ],
    };

    const code1 = await convertTrackToPattern(track, { quantize: true });
    expect(code1).toBeDefined();

    const code2 = await convertTrackToPattern(track, { quantize: false });
    expect(code2).toBeDefined();

    const code3 = await convertTrackToPattern(track, { preserveVelocity: true });
    expect(code3).toBeDefined();
  });

  it('should convert note numbers correctly across MIDI range', () => {
    expect(noteNumberToName(0)).toBe('c-1');
    expect(noteNumberToName(60)).toBe('c4'); // Middle C
    expect(noteNumberToName(69)).toBe('a4'); // A440
    expect(noteNumberToName(127)).toBe('g9');
  });
});

describe('Integration: Error handling', () => {
  it('should handle invalid ArrayBuffer gracefully', async () => {
    await expect(parseMidiFile(null)).rejects.toThrow('Input must be an ArrayBuffer');
  });

  it('should detect invalid MIDI files', () => {
    const invalidBuffer = new ArrayBuffer(10);
    expect(isValidMidiFile(invalidBuffer)).toBe(false);
  });
});

describe('Integration: Instrument mapping and track classification', () => {
  const mockSoundMap = {
    get: () => ({ 'gm_piano': {}, 'gm_epiano1': {}, 'bd': {}, 'sd': {}, 'hh': {}, 'bass': {} })
  };

  it('classifies piano track correctly with program', () => {
    const pianoTrack = {
      trackNumber: 0,
      trackName: 'Piano',
      noteCount: 10,
      program: 0,
      channel: 1,
      pitchRange: { min: 48, max: 72 },
      events: [],
    };

    expect(isDrumTrack(pianoTrack, pianoTrack.channel, pianoTrack.program)).toBe(false);
    expect(getBestInstrument(pianoTrack, mockSoundMap)).toBe('gm_piano');
  });

  it('detects drum track on channel 10', () => {
    const drumTrack = {
      trackNumber: 1,
      trackName: 'Drums',
      noteCount: 20,
      program: null,
      channel: 10,
      pitchRange: { min: 36, max: 50 },
      events: [],
    };

    expect(isDrumTrack(drumTrack, drumTrack.channel, drumTrack.program)).toBe(true);
    expect(getBestInstrument(drumTrack, mockSoundMap)).toBe('bd');
  });

  it('full pipeline: parse, classify, map, convert', async () => {
    // Create track with program and channel
    const track = {
      trackNumber: 0,
      trackName: 'Test Track',
      noteCount: 3,
      program: 0,
      channel: 1,
      pitchRange: { min: 48, max: 84 }, // Wide range (36 semitones) to avoid drum detection
      events: [
        { type: 'noteOn', noteNumber: 60, velocity: 100, absoluteTime: 0, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 62, velocity: 100, absoluteTime: 480, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 64, velocity: 100, absoluteTime: 960, deltaTime: 480 },
      ],
    };

    // Classify
    track.isDrum = isDrumTrack(track, track.channel, track.program);
    expect(track.isDrum).toBe(false);

    // Map instrument
    const instrument = getBestInstrument(track, mockSoundMap);
    expect(instrument).toBe('gm_piano');

    // Convert
    const pattern = await convertTrackToPattern(track, {
      ticksPerBeat: 480,
      tempo: 120,
      compress: true,
    });

    expect(pattern).toContain('note(');
    expect(pattern).toContain('.s(');
    expect(pattern).toContain('// Type: Melodic');
    expect(pattern).toContain('Program 0');
  });
});
