// GM program number to Strudel synth sound
export function gmProgramToSound(program) {
  if (program <= 7) return 'piano'; // Piano
  if (program <= 15) return 'triangle'; // Chromatic Percussion
  if (program <= 23) return 'square'; // Organ
  if (program <= 31) return 'sawtooth'; // Guitar
  if (program <= 39) return 'sine'; // Bass
  if (program <= 47) return 'sawtooth'; // Strings
  if (program <= 51) return 'sawtooth'; // String Ensemble
  if (program <= 54) return 'sine'; // Choir/Voice
  if (program === 55) return 'triangle'; // Orchestra Hit
  if (program <= 63) return 'square'; // Brass
  if (program <= 71) return 'sine'; // Reed
  if (program <= 79) return 'sine'; // Pipe
  if (program === 80) return 'square'; // Square lead
  if (program === 81) return 'sawtooth'; // Sawtooth lead
  if (program <= 87) return 'sawtooth'; // Synth Lead
  if (program <= 95) return 'sawtooth'; // Synth Pad
  if (program <= 103) return 'triangle'; // Synth Effects
  if (program <= 111) return 'sawtooth'; // Ethnic
  if (program <= 119) return 'triangle'; // Percussive
  if (program <= 127) return 'triangle'; // Sound Effects
  return 'piano';
}

// detect instrument from track name
export function detectInstrumentFromName(trackName) {
  if (!trackName) return null;
  const name = trackName.toLowerCase();

  if (name.includes('bass')) return 'sine';

  // check for "low" as standalone word
  const hasLow =
    name.startsWith('low ') ||
    name.startsWith('low-') ||
    name.endsWith(' low') ||
    name.endsWith('-low') ||
    name.includes(' low ') ||
    name.includes(' low-') ||
    name.includes('-low ') ||
    name.includes('-low-');
  if (hasLow) return 'sine';

  if (name.includes('vocal') || name.includes('voice') || name.includes('choir')) return 'sine';
  if (name.includes('lead') || name.includes('solo')) return 'sawtooth';
  if (name.includes('pad') || name.includes('string')) return 'sawtooth';
  if (name.includes('organ')) return 'square';
  if (name.includes('piano') || name.includes('keys') || name.includes('rhodes')) return 'piano';
  if (name.includes('brass') || name.includes('trumpet') || name.includes('trombone')) return 'square';
  if (name.includes('flute') || name.includes('pipe') || name.includes('whistle')) return 'sine';
  if (name.includes('guitar') || name.includes('gtr')) return 'sawtooth';

  return null;
}

// get sound for track, preferring name detection over program
export function getTrackSound(trackName, program) {
  if (trackName) {
    const sound = detectInstrumentFromName(trackName);
    if (sound) return sound;
  }
  if (program !== null && program !== undefined) {
    // Handle both object { number: 0 } or { name: "..." } and plain number
    const programNumber = typeof program === 'object' ? program.number : program;
    if (programNumber !== null && programNumber !== undefined) {
      return gmProgramToSound(programNumber);
    }
  }
  return 'piano';
}

// GM program names for display
export function gmProgramName(program) {
  const names = {
    0: 'Acoustic Grand Piano',
    1: 'Bright Acoustic Piano',
    2: 'Electric Grand Piano',
    3: 'Honky-tonk Piano',
    4: 'Electric Piano 1',
    5: 'Electric Piano 2',
    6: 'Harpsichord',
    7: 'Clavi',
    8: 'Celesta',
    9: 'Glockenspiel',
    10: 'Music Box',
    11: 'Vibraphone',
    12: 'Marimba',
    13: 'Xylophone',
    14: 'Tubular Bells',
    15: 'Dulcimer',
    16: 'Drawbar Organ',
    17: 'Percussive Organ',
    18: 'Rock Organ',
    19: 'Church Organ',
    20: 'Reed Organ',
    21: 'Accordion',
    22: 'Harmonica',
    23: 'Tango Accordion',
    24: 'Acoustic Guitar (nylon)',
    25: 'Acoustic Guitar (steel)',
    26: 'Electric Guitar (jazz)',
    27: 'Electric Guitar (clean)',
    28: 'Electric Guitar (muted)',
    29: 'Overdriven Guitar',
    30: 'Distortion Guitar',
    31: 'Guitar Harmonics',
    32: 'Acoustic Bass',
    33: 'Electric Bass (finger)',
    34: 'Electric Bass (pick)',
    35: 'Fretless Bass',
    36: 'Slap Bass 1',
    37: 'Slap Bass 2',
    38: 'Synth Bass 1',
    39: 'Synth Bass 2',
    40: 'Violin',
    41: 'Viola',
    42: 'Cello',
    43: 'Contrabass',
    44: 'Tremolo Strings',
    45: 'Pizzicato Strings',
    46: 'Orchestral Harp',
    47: 'Timpani',
    48: 'String Ensemble 1',
    49: 'String Ensemble 2',
    50: 'SynthStrings 1',
    51: 'SynthStrings 2',
    52: 'Choir Aahs',
    53: 'Voice Oohs',
    54: 'Synth Voice',
    55: 'Orchestra Hit',
    56: 'Trumpet',
    57: 'Trombone',
    58: 'Tuba',
    59: 'Muted Trumpet',
    60: 'French Horn',
    61: 'Brass Section',
    62: 'SynthBrass 1',
    63: 'SynthBrass 2',
    64: 'Soprano Sax',
    65: 'Alto Sax',
    66: 'Tenor Sax',
    67: 'Baritone Sax',
    68: 'Oboe',
    69: 'English Horn',
    70: 'Bassoon',
    71: 'Clarinet',
    72: 'Piccolo',
    73: 'Flute',
    74: 'Recorder',
    75: 'Pan Flute',
    76: 'Blown Bottle',
    77: 'Shakuhachi',
    78: 'Whistle',
    79: 'Ocarina',
    80: 'Lead 1 (square)',
    81: 'Lead 2 (sawtooth)',
    82: 'Lead 3 (calliope)',
    83: 'Lead 4 (chiff)',
    84: 'Lead 5 (charang)',
    85: 'Lead 6 (voice)',
    86: 'Lead 7 (fifths)',
    87: 'Lead 8 (bass + lead)',
    88: 'Pad 1 (new age)',
    89: 'Pad 2 (warm)',
    90: 'Pad 3 (polysynth)',
    91: 'Pad 4 (choir)',
    92: 'Pad 5 (bowed)',
    93: 'Pad 6 (metallic)',
    94: 'Pad 7 (halo)',
    95: 'Pad 8 (sweep)',
    96: 'FX 1 (rain)',
    97: 'FX 2 (soundtrack)',
    98: 'FX 3 (crystal)',
    99: 'FX 4 (atmosphere)',
    100: 'FX 5 (brightness)',
    101: 'FX 6 (goblins)',
    102: 'FX 7 (echoes)',
    103: 'FX 8 (sci-fi)',
    104: 'Sitar',
    105: 'Banjo',
    106: 'Shamisen',
    107: 'Koto',
    108: 'Kalimba',
    109: 'Bag pipe',
    110: 'Fiddle',
    111: 'Shanai',
    112: 'Tinkle Bell',
    113: 'Agogo',
    114: 'Steel Drums',
    115: 'Woodblock',
    116: 'Taiko Drum',
    117: 'Melodic Tom',
    118: 'Synth Drum',
    119: 'Reverse Cymbal',
    120: 'Guitar Fret Noise',
    121: 'Breath Noise',
    122: 'Seashore',
    123: 'Bird Tweet',
    124: 'Telephone Ring',
    125: 'Helicopter',
    126: 'Applause',
    127: 'Gunshot',
  };
  return names[program] || 'Unknown';
}
