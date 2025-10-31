#!/usr/bin/env node

import { readFile, writeFile } from 'fs/promises';
import { parseMidiFile, convertTrackToPattern, convertTrackWithSplit, noteNumberToName } from './index.mjs';
import { isDrumTrack } from './track-analyzer.mjs';
import { getBestInstrument } from './instrument-mapper.mjs';

const commands = {
  analyze: analyzeMidi,
  convert: convertMidi,
  help: showHelp,
};

async function analyzeMidi(filepath) {
  if (!filepath) {
    console.error('Error: Please provide a MIDI file path');
    console.error('Usage: pnpm midi:analyze <file.mid>');
    process.exit(1);
  }

  try {
    console.log(`\n=== Analyzing MIDI File ===`);
    console.log(`File: ${filepath}\n`);

    // Read the MIDI file
    const buffer = await readFile(filepath);
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    // Parse the file
    const parsed = await parseMidiFile(arrayBuffer);

    console.log('📄 File Information:');
    console.log(`  Format: ${parsed.format}`);
    console.log(`  Division: ${parsed.division} ticks per quarter note`);
    console.log(`  Tracks: ${parsed.tracks.length}`);

    // Tracks are already extracted by parseMidiFile
    const tracks = parsed.tracks;

    console.log('\n🎵 Track Details:\n');
    tracks.forEach((track, i) => {
      console.log(`Track ${i}: "${track.trackName}"`);
      console.log(`  ├─ Notes: ${track.noteCount}`);
      console.log(`  ├─ Duration: ${track.duration} ticks`);

      if (track.noteCount > 0) {
        console.log(`  ├─ Pitch range: MIDI ${track.pitchRange.min}-${track.pitchRange.max}`);

        // Show first few note events
        const noteEvents = track.events.filter(e => e.type === 'noteOn').slice(0, 5);
        if (noteEvents.length > 0) {
          console.log(`  └─ First notes:`);
          noteEvents.forEach(event => {
            console.log(`     • Note ${event.noteNumber} (vel ${event.velocity}) at tick ${event.absoluteTime}`);
          });
        }
      } else {
        console.log(`  └─ (empty track)`);
      }
      console.log('');
    });

    console.log('✅ Analysis complete\n');

  } catch (error) {
    console.error('❌ Error analyzing MIDI file:', error.message);
    process.exit(1);
  }
}

// Helper to extract option values
function extractOption(flag) {
  const index = process.argv.indexOf(flag);
  if (index !== -1 && index + 1 < process.argv.length) {
    return process.argv[index + 1];
  }
  return null;
}

// Helper to extract multiple option values
function extractAllOptions(flag) {
  const results = [];
  for (let i = 0; i < process.argv.length; i++) {
    if (process.argv[i] === flag && i + 1 < process.argv.length) {
      const value = process.argv[i + 1];
      const [track, instrument] = value.split(':');
      results.push({ track: parseInt(track), instrument });
      i++; // Skip next arg
    }
  }
  return results;
}

async function convertMidi(filepath, ...args) {
  if (!filepath) {
    console.error('Error: Please provide a MIDI file path');
    console.error('Usage: pnpm midi:convert <file.mid> [output.js] [--split] [--no-compress]');
    process.exit(1);
  }

  // Check for flags and filter them out from args
  const splitByPitch = process.argv.includes('--split');
  const compress = !process.argv.includes('--no-compress'); // Default to compress unless --no-compress
  const outputPath = args.find(arg => arg && !arg.startsWith('--'));

  // NEW: Parse new CLI flags
  const enableChords = process.argv.includes('--chords');
  const chordInstrument = extractOption('--chord-instrument') || 'gm_pad_1_new_age';
  const instrumentOverrides = extractAllOptions('--instrument');
  const drumsOnly = process.argv.includes('--drums-only');
  const noDrums = process.argv.includes('--no-drums');

  try {
    console.log(`\n=== Converting MIDI to Strudel Pattern ===`);
    console.log(`Input: ${filepath}`);
    if (splitByPitch) {
      console.log(`Mode: Split by pitch ranges`);
    }
    if (!compress) {
      console.log(`Compression: Disabled (--no-compress)`);
    }
    console.log('');

    // Read the MIDI file
    const buffer = await readFile(filepath);
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    // Parse the file
    const parsed = await parseMidiFile(arrayBuffer);

    // NEW: Classify tracks
    const tracks = parsed.tracks.map(track => {
      track.isDrum = isDrumTrack(track, track.channel, track.program);
      return track;
    });

    // NEW: Filter tracks based on flags
    let tracksToConvert = tracks;
    if (drumsOnly) {
      tracksToConvert = tracks.filter(t => t.isDrum);
      console.log(`Mode: Drums only\n`);
    } else if (noDrums) {
      tracksToConvert = tracks.filter(t => !t.isDrum);
      console.log(`Mode: Exclude drums\n`);
    }

    console.log(`Found ${tracks.length} track(s), converting ${tracksToConvert.length}\n`);

    // Convert each track
    const patterns = [];
    for (const track of tracksToConvert) {
      if (track.noteCount > 0) {
        // NEW: Apply instrument overrides
        const instrumentOverride = instrumentOverrides.find(
          o => o.track === track.trackNumber
        )?.instrument;

        console.log(`Converting Track ${track.trackNumber}: "${track.trackName}"`);
        console.log(`  ├─ Type: ${track.isDrum ? 'Drums' : 'Melodic'}`);
        console.log(`  ├─ Channel: ${track.channel || 'unknown'}`);
        console.log(`  └─ Program: ${track.program !== null ? track.program : 'none'}`);

        if (splitByPitch) {
          // Split by pitch and convert each sub-track
          const splitPatterns = await convertTrackWithSplit(track, {
            ticksPerBeat: parsed.division,
            quantizeSubdivision: 16,
            tempo: parsed.tempo,
            timeSignature: parsed.timeSignature,
            compress,
            instrumentOverride,
            enableChords: enableChords && !track.isDrum,
            chordInstrument,
            useSoundMap: false, // CLI mode: don't try to import superdough
          });

          splitPatterns.forEach((sp) => {
            console.log(`  ├─ ${sp.name}: ${sp.noteCount} notes (${noteNumberToName(sp.pitchRange.min)}-${noteNumberToName(sp.pitchRange.max)})`);
            patterns.push({
              trackName: sp.name,
              trackIndex: track.trackNumber,
              code: sp.code,
            });
          });
        } else {
          // Convert entire track
          const pattern = await convertTrackToPattern(track, {
            ticksPerBeat: parsed.division,
            quantizeSubdivision: 16,
            tempo: parsed.tempo,
            timeSignature: parsed.timeSignature,
            compress,
            instrumentOverride,
            enableChords: enableChords && !track.isDrum,
            chordInstrument,
            useSoundMap: false, // CLI mode: don't try to import superdough
          });
          patterns.push({
            trackName: track.trackName,
            trackIndex: track.trackNumber,
            code: pattern,
          });
        }
      } else {
        console.log(`Skipping Track ${track.trackNumber}: "${track.trackName}" (empty)`);
      }
    }

    if (patterns.length === 0) {
      console.log('\n⚠️  No tracks with notes found');
      process.exit(0);
    }

    // Generate complete code
    let fullCode = `// Converted from: ${filepath}\n`;
    fullCode += `// Generated: ${new Date().toISOString()}\n`;
    fullCode += `// Tracks: ${patterns.length}\n`;
    if (splitByPitch) {
      fullCode += `// Split by pitch ranges\n`;
    }
    fullCode += '\n';

    if (patterns.length === 1) {
      // Single track - output directly
      fullCode += patterns[0].code;
    } else {
      // Multiple tracks - create stack
      patterns.forEach(({ trackName, trackIndex, code }, i) => {
        fullCode += `// ${trackName}\n`;
        fullCode += `const track${i} = ${code};\n\n`;
      });

      fullCode += `// Play all tracks together\n`;
      fullCode += `stack(\n`;
      patterns.forEach((_, i) => {
        fullCode += `  track${i}${i < patterns.length - 1 ? ',' : ''}\n`;
      });
      fullCode += `)`;
    }

    // Output
    if (outputPath) {
      await writeFile(outputPath, fullCode, 'utf-8');
      console.log(`\n✅ Conversion complete!`);
      console.log(`📝 Output written to: ${outputPath}`);
    } else {
      console.log('\n=== Generated Strudel Code ===\n');
      console.log(fullCode);
      console.log('\n✅ Conversion complete!');
    }

  } catch (error) {
    console.error('❌ Error converting MIDI file:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

function showHelp() {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           Strudel MIDI Import CLI                             ║
╚═══════════════════════════════════════════════════════════════╝

Commands:

  pnpm midi:analyze <file.mid>
    Analyze a MIDI file and display track information

  pnpm midi:convert <file.mid> [output.js] [options]
    Convert a MIDI file to Strudel pattern code

Options:

  --split
    Split tracks by pitch ranges (bass/mid/high)

  --no-compress
    Disable pattern compression (show all notes)

  --chords
    Generate chord progressions for melodic tracks

  --chord-instrument <name>
    Specify instrument for generated chords (default: gm_pad_1_new_age)
    Example: --chord-instrument gm_string_ensemble_1

  --instrument <track>:<sound>
    Override instrument for specific track (can be used multiple times)
    Example: --instrument 0:gm_piano --instrument 1:bass

  --drums-only
    Convert only drum tracks

  --no-drums
    Exclude drum tracks from conversion

Examples:

  # Convert with intelligent instrument mapping
  pnpm midi:convert song.mid

  # Add generated chords
  pnpm midi:convert melody.mid --chords

  # Customize instruments
  pnpm midi:convert song.mid --instrument 0:gm_piano --instrument 2:bass

  # Only drums with specific instrument for chords
  pnpm midi:convert full-song.mid --drums-only --chords --chord-instrument gm_pad_2_warm

`);
}

// Main CLI handler
async function main() {
  const [,, command, ...args] = process.argv;

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    showHelp();
    process.exit(0);
  }

  const handler = commands[command];

  if (!handler) {
    console.error(`❌ Unknown command: ${command}`);
    console.error('Run "pnpm midi:help" for usage information');
    process.exit(1);
  }

  await handler(...args);
}

main().catch(error => {
  console.error('❌ Unexpected error:', error);
  process.exit(1);
});
