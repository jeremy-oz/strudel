# @strudel/midifile

Load MIDI files as Strudel patterns.

## Usage

```javascript
// Load and play a MIDI file
midifile('https://example.com/song.mid').s('piano')

// Select specific track
midifile('https://example.com/song.mid', { track: 0 }).s('piano')

// Stack tracks with different sounds
stack(
  midifile(url, { track: 0 }).s('piano'),
  midifile(url, { track: 1 }).s('bass')
)
```

## Features

- Loads MIDI files from URLs
- Converts notes to Strudel patterns with proper timing
- Multi-track support with track selection
- Preserves velocity as gain
- Maps MIDI CC to Strudel controls (pan, cutoff, reverb, etc.)
- Automatic caching

## API

**`midifile(url, options)`**

Returns a Pattern that loads and plays the MIDI file.

- `url` - URL to MIDI file
- `options.track` - Select specific track (0-indexed)
- `options.merge` - Merge all tracks (default: true)

**`clearMidiCache()`**

Clears the MIDI file cache.
