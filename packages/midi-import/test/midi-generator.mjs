/**
 * MIDI Test File Generator
 * Creates binary MIDI files for offline testing
 * Uses midi-file library (writeMidi function)
 */

import { writeMidi } from 'midi-file';
import { writeFile } from 'fs/promises';

/**
 * Generate a simple piano MIDI file
 * @returns {Object} MIDI data structure
 */
export function generatePianoMidi() {
  return {
    header: {
      format: 0,
      numTracks: 1,
      ticksPerBeat: 480,
    },
    tracks: [
      [
        { type: 'trackName', text: 'Piano', deltaTime: 0 },
        { type: 'programChange', programNumber: 0, channel: 0, deltaTime: 0 },
        { type: 'setTempo', microsecondsPerBeat: 500000, deltaTime: 0 }, // 120 BPM
        { type: 'timeSignature', numerator: 4, denominator: 4, metronome: 24, thirtyseconds: 8, deltaTime: 0 },

        // C major scale
        { type: 'noteOn', noteNumber: 60, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 60, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 62, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 62, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 64, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 64, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 65, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 65, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 67, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 67, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 69, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 69, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 71, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 71, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 72, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 72, velocity: 0, channel: 0, deltaTime: 480 },

        { type: 'endOfTrack', deltaTime: 0 },
      ],
    ],
  };
}

/**
 * Generate a drum track MIDI file
 * @returns {Object} MIDI data structure
 */
export function generateDrumMidi() {
  return {
    header: {
      format: 0,
      numTracks: 1,
      ticksPerBeat: 480,
    },
    tracks: [
      [
        { type: 'trackName', text: 'Drums', deltaTime: 0 },
        { type: 'setTempo', microsecondsPerBeat: 500000, deltaTime: 0 }, // 120 BPM
        { type: 'timeSignature', numerator: 4, denominator: 4, metronome: 24, thirtyseconds: 8, deltaTime: 0 },

        // Basic drum pattern (kick, snare, hihat on channel 10)
        // Beat 1
        { type: 'noteOn', noteNumber: 36, velocity: 100, channel: 9, deltaTime: 0 }, // Kick
        { type: 'noteOn', noteNumber: 42, velocity: 80, channel: 9, deltaTime: 0 }, // Closed HH
        { type: 'noteOff', noteNumber: 36, velocity: 0, channel: 9, deltaTime: 240 },
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 0 },

        // Beat 1.5
        { type: 'noteOn', noteNumber: 42, velocity: 60, channel: 9, deltaTime: 240 }, // Closed HH
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 240 },

        // Beat 2
        { type: 'noteOn', noteNumber: 38, velocity: 100, channel: 9, deltaTime: 240 }, // Snare
        { type: 'noteOn', noteNumber: 42, velocity: 80, channel: 9, deltaTime: 0 }, // Closed HH
        { type: 'noteOff', noteNumber: 38, velocity: 0, channel: 9, deltaTime: 240 },
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 0 },

        // Beat 2.5
        { type: 'noteOn', noteNumber: 42, velocity: 60, channel: 9, deltaTime: 240 }, // Closed HH
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 240 },

        // Beat 3
        { type: 'noteOn', noteNumber: 36, velocity: 100, channel: 9, deltaTime: 240 }, // Kick
        { type: 'noteOn', noteNumber: 42, velocity: 80, channel: 9, deltaTime: 0 }, // Closed HH
        { type: 'noteOff', noteNumber: 36, velocity: 0, channel: 9, deltaTime: 240 },
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 0 },

        // Beat 3.5
        { type: 'noteOn', noteNumber: 42, velocity: 60, channel: 9, deltaTime: 240 }, // Closed HH
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 240 },

        // Beat 4
        { type: 'noteOn', noteNumber: 38, velocity: 100, channel: 9, deltaTime: 240 }, // Snare
        { type: 'noteOn', noteNumber: 42, velocity: 80, channel: 9, deltaTime: 0 }, // Closed HH
        { type: 'noteOff', noteNumber: 38, velocity: 0, channel: 9, deltaTime: 240 },
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 0 },

        // Beat 4.5
        { type: 'noteOn', noteNumber: 42, velocity: 60, channel: 9, deltaTime: 240 }, // Closed HH
        { type: 'noteOff', noteNumber: 42, velocity: 0, channel: 9, deltaTime: 240 },

        { type: 'endOfTrack', deltaTime: 0 },
      ],
    ],
  };
}

/**
 * Generate a multi-track MIDI file
 * @returns {Object} MIDI data structure
 */
export function generateMultiTrackMidi() {
  return {
    header: {
      format: 1,
      numTracks: 3,
      ticksPerBeat: 480,
    },
    tracks: [
      // Track 0: Tempo and time signature
      [
        { type: 'trackName', text: 'Tempo Track', deltaTime: 0 },
        { type: 'setTempo', microsecondsPerBeat: 500000, deltaTime: 0 }, // 120 BPM
        { type: 'timeSignature', numerator: 4, denominator: 4, metronome: 24, thirtyseconds: 8, deltaTime: 0 },
        { type: 'endOfTrack', deltaTime: 1920 },
      ],
      // Track 1: Piano
      [
        { type: 'trackName', text: 'Piano', deltaTime: 0 },
        { type: 'programChange', programNumber: 0, channel: 0, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 60, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 60, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 64, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 64, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 67, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 67, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 72, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 72, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
      // Track 2: Bass
      [
        { type: 'trackName', text: 'Bass', deltaTime: 0 },
        { type: 'programChange', programNumber: 32, channel: 1, deltaTime: 0 }, // Acoustic Bass
        { type: 'noteOn', noteNumber: 36, velocity: 100, channel: 1, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 36, velocity: 0, channel: 1, deltaTime: 960 },
        { type: 'noteOn', noteNumber: 43, velocity: 100, channel: 1, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 43, velocity: 0, channel: 1, deltaTime: 960 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
    ],
  };
}

/**
 * Generate a MIDI file with various instruments
 * @returns {Object} MIDI data structure
 */
export function generateInstrumentShowcaseMidi() {
  return {
    header: {
      format: 1,
      numTracks: 5,
      ticksPerBeat: 480,
    },
    tracks: [
      // Track 0: Tempo
      [
        { type: 'trackName', text: 'Tempo', deltaTime: 0 },
        { type: 'setTempo', microsecondsPerBeat: 500000, deltaTime: 0 },
        { type: 'endOfTrack', deltaTime: 1920 },
      ],
      // Track 1: Acoustic Grand Piano (0)
      [
        { type: 'trackName', text: 'Piano', deltaTime: 0 },
        { type: 'programChange', programNumber: 0, channel: 0, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 60, velocity: 100, channel: 0, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 60, velocity: 0, channel: 0, deltaTime: 480 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
      // Track 2: Electric Guitar (27)
      [
        { type: 'trackName', text: 'Guitar', deltaTime: 0 },
        { type: 'programChange', programNumber: 27, channel: 1, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 64, velocity: 100, channel: 1, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 64, velocity: 0, channel: 1, deltaTime: 480 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
      // Track 3: Strings (48)
      [
        { type: 'trackName', text: 'Strings', deltaTime: 0 },
        { type: 'programChange', programNumber: 48, channel: 2, deltaTime: 0 },
        { type: 'noteOn', noteNumber: 67, velocity: 80, channel: 2, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 67, velocity: 0, channel: 2, deltaTime: 960 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
      // Track 4: Drums (channel 10)
      [
        { type: 'trackName', text: 'Drums', deltaTime: 0 },
        { type: 'noteOn', noteNumber: 36, velocity: 100, channel: 9, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 36, velocity: 0, channel: 9, deltaTime: 480 },
        { type: 'noteOn', noteNumber: 38, velocity: 100, channel: 9, deltaTime: 0 },
        { type: 'noteOff', noteNumber: 38, velocity: 0, channel: 9, deltaTime: 480 },
        { type: 'endOfTrack', deltaTime: 0 },
      ],
    ],
  };
}

/**
 * Write MIDI data to file
 * @param {Object} midiData - MIDI data structure from midi-file format
 * @param {string} filepath - Output path
 */
export async function writeMidiToFile(midiData, filepath) {
  const buffer = Buffer.from(writeMidi(midiData));
  await writeFile(filepath, buffer);
}

/**
 * Generate all test MIDI files
 */
export async function generateAllTestFiles() {
  const testDir = './test/fixtures';

  await writeMidiToFile(generatePianoMidi(), `${testDir}/piano.mid`);
  console.log('✓ Generated piano.mid');

  await writeMidiToFile(generateDrumMidi(), `${testDir}/drums.mid`);
  console.log('✓ Generated drums.mid');

  await writeMidiToFile(generateMultiTrackMidi(), `${testDir}/multi-track.mid`);
  console.log('✓ Generated multi-track.mid');

  await writeMidiToFile(generateInstrumentShowcaseMidi(), `${testDir}/instruments.mid`);
  console.log('✓ Generated instruments.mid');

  console.log('\n✅ All test MIDI files generated successfully');
}
