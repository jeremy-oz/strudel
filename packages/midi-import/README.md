# @strudel/midi-import

MIDI file import and conversion to Strudel patterns with intelligent instrument mapping and chord generation.

## Installation

```bash
pnpm add @strudel/midi-import
```

## Features

- Parse standard MIDI files (format 0, 1, and 2)
- **Intelligent instrument mapping** using MIDI program changes and General MIDI standard
- **Automatic drum detection** via channel 10, keywords, and pitch range analysis
- **Chord generation** from melodies with automatic key detection
- Track-by-pitch splitting for complex arrangements
- Configurable quantization and velocity preservation
- CLI tool for quick conversions

## Usage

### Programmatic API

```javascript
import { parseMidiFile, convertTrackToPattern } from '@strudel/midi-import';

// Parse a MIDI file
const midiData = await parseMidiFile(arrayBuffer);

// Convert a track to Strudel pattern code
const patternCode = await convertTrackToPattern(midiData.tracks[0], {
  tempo: 120,
  compress: true,
  enableChords: false,
});
```

### CLI Commands

```bash
# Analyze a MIDI file
pnpm midi:analyze song.mid

# Basic conversion
pnpm midi:convert song.mid output.js

# Convert with intelligent instrument mapping (default)
pnpm midi:convert song.mid

# Generate harmonizing chords
pnpm midi:convert melody.mid --chords

# Use custom chord instrument
pnpm midi:convert song.mid --chords --chord-instrument gm_string_ensemble_1

# Override specific track instruments
pnpm midi:convert song.mid --instrument 0:gm_piano --instrument 2:bass

# Convert only drum tracks
pnpm midi:convert full-song.mid --drums-only

# Exclude drums from conversion
pnpm midi:convert song.mid --no-drums

# Split tracks by pitch range
pnpm midi:convert song.mid --split

# Disable pattern compression
pnpm midi:convert song.mid --no-compress
```

## New Features

### Intelligent Instrument Mapping

The converter automatically maps MIDI instruments to Strudel sounds using:

1. **MIDI Program Changes** - Maps all 128 General MIDI programs (e.g., Program 0 → `gm_piano`)
2. **Track Name Search** - Searches available sounds for matches (e.g., "Piano Lead" → `gm_piano`)
3. **Pitch Range Fallback** - Uses pitch range to select appropriate synth sounds

### Drum Detection

Automatically identifies drum tracks using:

- MIDI Channel 10 (GM drums standard)
- Track name keywords ("drum", "perc", "kick", "snare", etc.)
- Pitch range analysis (narrow range in GM drum note region)

### Chord Generation

Generate harmonizing chord progressions from melodies:

```bash
pnpm midi:convert melody.mid --chords
```

Features:
- Automatic musical key detection using pitch histogram correlation
- Smart chord progressions (I-V-vi-IV for major, i-iv-v-i for minor)
- Customizable chord instrument
- Outputs `stack(melody, chords)` pattern

## How It Works

### Program Change Mapping

The converter includes a complete General MIDI Level 1 Sound Set mapping with 128 instruments:

- Programs 0-7: Piano family → `gm_piano`, `gm_epiano1`, etc.
- Programs 24-31: Guitar family → `gm_acoustic_guitar_nylon`, `gm_electric_guitar_clean`, etc.
- Programs 32-39: Bass family → `gm_acoustic_bass`, `gm_electric_bass_finger`, etc.
- Programs 40-55: Strings/Ensemble → `gm_violin`, `gm_string_ensemble_1`, etc.
- And more...

### Drum Note Mapping

GM drum notes (35-81) are mapped to Strudel drum sounds:

- 35-36: Bass Drum → `bd`
- 38, 40: Snare → `sd`
- 42, 44, 46: Hi-Hat → `hh`, `hh`, `oh`
- 49, 51, 57: Cymbals → `cy`, `ride`, `crash`
- And more...

### Track Classification

Each track is analyzed for:
- Most frequent MIDI program number
- Most frequent MIDI channel (1-16)
- Drum vs. melodic classification
- Pitch range and note patterns

## Migration Guide

All new features are **opt-in** and backward compatible:

- Default behavior is unchanged - existing code will work as before
- Intelligent instrument mapping is enabled by default but uses fallbacks
- Chord generation requires `--chords` flag or `enableChords: true` option
- CLI flags are additive - no breaking changes

### Upgrading

```javascript
// Before
const pattern = convertTrackToPattern(track);

// After (with new features)
const pattern = await convertTrackToPattern(track, {
  enableChords: true,
  chordInstrument: 'gm_pad_1_new_age',
});
```

## Examples

### Convert a Piano MIDI File

```bash
pnpm midi:convert piano.mid output.js
```

Output:
```javascript
// Piano | 120 BPM | 8 events
// Type: Melodic (Program 0)
note("c4 d4 e4 f4 g4 a4 b4 c5")
  .s("gm_piano")
```

### Generate Chords for a Melody

```bash
pnpm midi:convert melody.mid --chords
```

Output:
```javascript
// Main melody
const melody = note("c4 e4 g4 c5")
  .s("gm_piano");

// Generated chords
const chords = note("<[C3,E3,G3] [G3,B3,D4] [A3,C4,E4] [F3,A3,C4]>")
  .s("gm_pad_1_new_age")
  .release(0.5)
  .gain(0.6);

stack(melody, chords)
```

## API Reference

### `parseMidiFile(arrayBuffer)`

Parses a MIDI file and returns structured data.

**Returns:** `Promise<Object>` with `{ format, division, tracks, tempo, timeSignature }`

### `convertTrackToPattern(track, options)`

Converts a MIDI track to Strudel pattern code.

**Options:**
- `tempo` (number): BPM, default 120
- `compress` (boolean): Enable pattern compression, default true
- `enableChords` (boolean): Generate chord progression, default false
- `chordInstrument` (string): Instrument for chords, default 'gm_pad_1_new_age'
- `instrumentOverride` (string): Force specific instrument
- `quantizeSubdivision` (number): Quantization grid, default 16
- `ticksPerBeat` (number): MIDI ticks per quarter note

**Returns:** `Promise<string>` - Strudel pattern code

## Contributing

This package is part of the Strudel project. See the main repository for contribution guidelines.
