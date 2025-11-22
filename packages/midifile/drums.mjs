// GM drum note to Strudel sample name
export function gmDrumToSample(noteNum) {
  const mapping = {
    // Bass Drums
    35: 'bd',
    36: 'bd',
    // Snare
    37: 'rim',
    38: 'sd',
    40: 'sd',
    // Hand Clap
    39: 'cp',
    // Toms
    41: 'lt',
    43: 'lt',
    45: 'mt',
    47: 'mt',
    48: 'ht',
    50: 'ht',
    // Hi-Hats
    42: 'hh',
    44: 'hh',
    46: 'oh',
    // Cymbals
    49: 'cr',
    52: 'cr',
    55: 'cr',
    57: 'cr',
    // Ride
    51: 'rd',
    53: 'rd',
    59: 'rd',
    // Percussion
    54: 'tb',
    56: 'cb',
    58: 'cb',
    // Latin
    60: 'lt',
    61: 'lt',
    62: 'mt',
    63: 'mt',
    64: 'mt',
    65: 'lt',
    66: 'lt',
    67: 'cb',
    68: 'cb',
    69: 'sh',
    70: 'sh',
    // Other
    71: 'cp',
    72: 'cp',
    73: 'cp',
    74: 'cp',
    75: 'cp',
    76: 'cb',
    77: 'cb',
    78: 'cp',
    79: 'cp',
    80: 'cb',
    81: 'cb',
  };
  return mapping[noteNum] || null;
}

// human-readable GM drum names
export function gmDrumName(noteNum) {
  const names = {
    35: 'Acoustic Bass Drum',
    36: 'Bass Drum 1',
    37: 'Side Stick',
    38: 'Acoustic Snare',
    39: 'Hand Clap',
    40: 'Electric Snare',
    41: 'Low Floor Tom',
    42: 'Closed Hi-Hat',
    43: 'High Floor Tom',
    44: 'Pedal Hi-Hat',
    45: 'Low Tom',
    46: 'Open Hi-Hat',
    47: 'Low-Mid Tom',
    48: 'Hi-Mid Tom',
    49: 'Crash Cymbal 1',
    50: 'High Tom',
    51: 'Ride Cymbal 1',
    52: 'Chinese Cymbal',
    53: 'Ride Bell',
    54: 'Tambourine',
    55: 'Splash Cymbal',
    56: 'Cowbell',
    57: 'Crash Cymbal 2',
    58: 'Vibraslap',
    59: 'Ride Cymbal 2',
    60: 'Hi Bongo',
    61: 'Low Bongo',
    62: 'Mute Hi Conga',
    63: 'Open Hi Conga',
    64: 'Low Conga',
    65: 'High Timbale',
    66: 'Low Timbale',
    67: 'High Agogo',
    68: 'Low Agogo',
    69: 'Cabasa',
    70: 'Maracas',
    71: 'Short Whistle',
    72: 'Long Whistle',
    73: 'Short Guiro',
    74: 'Long Guiro',
    75: 'Claves',
    76: 'Hi Wood Block',
    77: 'Low Wood Block',
    78: 'Mute Cuica',
    79: 'Open Cuica',
    80: 'Mute Triangle',
    81: 'Open Triangle',
  };
  return names[noteNum] || 'Unknown Drum';
}

// detect drum track by name keywords
export function isDrumTrackName(trackName) {
  if (!trackName) return false;
  const nameLower = trackName.toLowerCase();
  const keywords = [
    'kick',
    'bd',
    'bass drum',
    'snare',
    'sd',
    'hat',
    'hh',
    'hihat',
    'hi-hat',
    'cymbal',
    'crash',
    'ride',
    'tom',
    'toms',
    'perc',
    'percussion',
    'drum',
    'drums',
    'clap',
    'snap',
    'rim',
    'rimshot',
    'cowbell',
    'clave',
    'shaker',
    'tambourine',
    'maracas',
    'bongo',
    'conga',
    'timbale',
  ];
  const words = nameLower.split(/[^a-z0-9]+/).filter((w) => w.length > 0);
  return keywords.some((kw) => (kw.includes(' ') ? nameLower.includes(kw) : words.includes(kw)));
}

// GM drum channel is 9 (0-indexed)
export function isDrumChannel(channel) {
  return channel === 9;
}
