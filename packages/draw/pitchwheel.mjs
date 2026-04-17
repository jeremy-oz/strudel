import { Pattern, midiToFreq, getFrequency, getPlayableNoteValue } from '@strudel/core';
import { getTheme, getDrawContext } from './draw.mjs';
const circlePos = (cx, cy, radius, angle) => {
  angle = angle * Math.PI * 2;
  const x = Math.sin(angle) * radius + cx;
  const y = Math.cos(angle) * radius + cy;
  return [x, y];
};

// centsTo12Note maps cents to note in 12TET
// including sharps and flats
const centsTo12Note = {
  0: 'A',
  77: 'A#',
  116: 'Bb',
  194: 'B',
  271: 'B#',
  310: 'C',
  387: 'C#',
  426: 'Db',
  503: 'D',
  581: 'D#',
  619: 'Eb',
  697: 'E',
  813: 'F',
  890: 'F#',
  929: 'Gb',
  1006: 'G',
  1084: 'G#',
  1123: 'Ab',
};

// construct reversed {note: cents} object from above
const revCentsTo12Note = Object.keys(centsTo12Note).map((key) => [centsTo12Note[key], key]);
const twelveNoteToCents = Object.fromEntries(revCentsTo12Note);

const noteSymbolMap = {
  b: '♭',
  '#': '♯',
};
// centsToANoteMap is based on 31edo, which also contains all 12edo notes
// as this is an approximation, please only use this for visualization/closest match only
// ⦉ = half-flat; ‡ = half-sharp
const centsToANoteMap = {
  0: 'A',
  39: 'A‡', // or Bbb
  77: 'A♯',
  116: 'B♭',
  155: 'B⦉', // or A##
  194: 'B',
  232: 'B‡', // or Cb
  271: 'B♯', // or C<
  310: 'C',
  348: 'C‡', // or B## or Dbb
  387: 'C♯',
  426: 'D♭',
  465: 'D⦉', // or C##
  503: 'D',
  542: 'D‡', // or Ebb
  581: 'D♯',
  619: 'E♭',
  658: 'E⦉', // or D## or Fbb
  697: 'E',
  735: 'E‡', // or Fb
  774: 'F⦉', // or E#
  813: 'F',
  852: 'F‡', // or E## or Gbb
  890: 'F♯',
  929: 'G♭',
  968: 'G⦉', // or F##
  1006: 'G',
  1045: 'G‡', // or Abb
  1084: 'G♯',
  1123: 'A♭',
  1162: 'A⦉', // or G##
};
// construct reversed {note: cents} object from above
const reverseNoteArray = Object.keys(centsToANoteMap).map((key) => [centsToANoteMap[key], key]);
const noteToCentsMap = Object.fromEntries(reverseNoteArray);

const midiOffsetFromC = {
  auto: 0,
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

// make these global variables so they can be easily referenced
const midiNoteToFreq = {
  Bb1: midiToFreq(34),
  B1: midiToFreq(35),
  C2: midiToFreq(36),
  D2: midiToFreq(38),
  E2: midiToFreq(40),
  F2: midiToFreq(41),
  G2: midiToFreq(43),
  A2: midiToFreq(45),
  Bb2: midiToFreq(34),
  B2: midiToFreq(47),
  c: midiToFreq(36 + 12),
  d: midiToFreq(38 + 12),
  e: midiToFreq(40 + 12),
  f: midiToFreq(41 + 12),
  g: midiToFreq(43 + 12),
  a: midiToFreq(45 + 12),
  b: midiToFreq(47 + 12),
  auto: midiToFreq(36 + 12), // default auto to C if not found in scale or xen baseFreq
  C: midiToFreq(36 + 12),
  'C#': midiToFreq(37 + 12),
  Db: midiToFreq(37 + 12),
  D: midiToFreq(38 + 12),
  'D#': midiToFreq(39 + 12),
  Eb: midiToFreq(39 + 12),
  E: midiToFreq(40 + 12),
  Fb: midiToFreq(40 + 12),
  'E#': midiToFreq(41 + 12),
  F: midiToFreq(41 + 12),
  'F#': midiToFreq(42 + 12),
  Gb: midiToFreq(42 + 12),
  G: midiToFreq(43 + 12),
  'G#': midiToFreq(44 + 12),
  Ab: midiToFreq(44 + 12),
  A: midiToFreq(45 + 12),
  'A#': midiToFreq(46 + 12),
  Bb: midiToFreq(46 + 12),
  B: midiToFreq(47 + 12),
  Cb: midiToFreq(47 + 12),
  C3: midiToFreq(36 + 24),
  D3: midiToFreq(38 + 24),
  E3: midiToFreq(40 + 24),
  F3: midiToFreq(41 + 24),
  G3: midiToFreq(43 + 24),
  A3: midiToFreq(45 + 24),
  B3: midiToFreq(47 + 24),
};

const freq2Note = {
  [Math.round(midiToFreq(36 - 24))]: 'C',
  [Math.round(midiToFreq(37 - 24))]: 'C#',
  [Math.round(midiToFreq(38 - 24))]: 'D',
  [Math.round(midiToFreq(39 - 24))]: 'D#',
  [Math.round(midiToFreq(40 - 24))]: 'E',
  [Math.round(midiToFreq(41 - 24))]: 'F',
  [Math.round(midiToFreq(42 - 24))]: 'F#',
  [Math.round(midiToFreq(43 - 24))]: 'G',
  [Math.round(midiToFreq(44 - 24))]: 'G#',
  [Math.round(midiToFreq(45 - 24))]: 'A',
  [Math.round(midiToFreq(46 - 24))]: 'A#',
  [Math.round(midiToFreq(47 - 24))]: 'B',
  [Math.round(midiToFreq(36 - 12))]: 'C',
  [Math.round(midiToFreq(37 - 12))]: 'C#',
  [Math.round(midiToFreq(38 - 12))]: 'D',
  [Math.round(midiToFreq(39 - 12))]: 'D#',
  [Math.round(midiToFreq(40 - 12))]: 'E',
  [Math.round(midiToFreq(41 - 12))]: 'F',
  [Math.round(midiToFreq(42 - 12))]: 'F#',
  [Math.round(midiToFreq(43 - 12))]: 'G',
  [Math.round(midiToFreq(44 - 12))]: 'G#',
  [Math.round(midiToFreq(45 - 12))]: 'A',
  [Math.round(midiToFreq(46 - 12))]: 'A#',
  [Math.round(midiToFreq(47 - 12))]: 'B',
  [Math.round(midiToFreq(36))]: 'C',
  [Math.round(midiToFreq(37))]: 'C#',
  [Math.round(midiToFreq(38))]: 'D',
  [Math.round(midiToFreq(39))]: 'D#',
  [Math.round(midiToFreq(40))]: 'E',
  [Math.round(midiToFreq(41))]: 'F',
  [Math.round(midiToFreq(42))]: 'F#',
  [Math.round(midiToFreq(43))]: 'G',
  [Math.round(midiToFreq(44))]: 'G#',
  [Math.round(midiToFreq(45))]: 'A',
  [Math.round(midiToFreq(46))]: 'A#',
  [Math.round(midiToFreq(47))]: 'B',
  [Math.round(midiToFreq(36 + 12))]: 'C',
  [Math.round(midiToFreq(37 + 12))]: 'C#',
  [Math.round(midiToFreq(38 + 12))]: 'D',
  [Math.round(midiToFreq(39 + 12))]: 'D#',
  [Math.round(midiToFreq(40 + 12))]: 'E',
  [Math.round(midiToFreq(41 + 12))]: 'F',
  [Math.round(midiToFreq(42 + 12))]: 'F#',
  [Math.round(midiToFreq(43 + 12))]: 'G',
  [Math.round(midiToFreq(44 + 12))]: 'G#',
  [Math.round(midiToFreq(45 + 12))]: 'A',
  [Math.round(midiToFreq(46 + 12))]: 'A#',
  [Math.round(midiToFreq(47 + 12))]: 'B',
  [Math.round(midiToFreq(36 + 24))]: 'C',
  [Math.round(midiToFreq(37 + 24))]: 'C#',
  [Math.round(midiToFreq(38 + 24))]: 'D',
  [Math.round(midiToFreq(39 + 24))]: 'D#',
  [Math.round(midiToFreq(40 + 24))]: 'E',
  [Math.round(midiToFreq(41 + 24))]: 'F',
  [Math.round(midiToFreq(42 + 24))]: 'F#',
  [Math.round(midiToFreq(43 + 24))]: 'G',
  [Math.round(midiToFreq(44 + 24))]: 'G#',
  [Math.round(midiToFreq(45 + 24))]: 'A',
  [Math.round(midiToFreq(46 + 24))]: 'A#',
  [Math.round(midiToFreq(47 + 24))]: 'B',
};

const findRootCents = (root = 'C', twelveTET = false) => {
  let rootFreq = root; // if root is a lettered string, lookup its freq

  if (Number(root) != root) {
    rootFreq = midiNoteToFreq[root];
  }
  rootFreq = Math.round(rootFreq);
  const nt = freq2Note[rootFreq];
  return twelveTET ? Number(twelveNoteToCents[nt]) : Number(noteToCentsMap[nt]);
};

// centsToNote copies the centsToANoteMap, and offsets its cents based on root cents
// then seek note based on nearest cetns
function centsToNote(cents = 0, root = 'C', twelveTET = false) {
  let rootFreq = root; // if root is a lettered string, lookup its freq
  if (Number(root) != root) {
    rootFreq = midiNoteToFreq[root];
  }
  rootFreq = Math.round(rootFreq);
  cents = Math.round(cents + findRootCents(rootFreq, twelveTET));
  // if rootNote='C', rootCents=310, cents=400,then (+310) = 710 => 'E'
  while (cents > 1200) {
    cents -= 1200;
  }
  let lookup = {};
  twelveTET ? (lookup = centsTo12Note) : (lookup = centsToANoteMap);
  // round cents to nearest integer,
  // then seek 0, +1, seek -1
  // if not found, then seek 0, +2, -2... continue until found
  for (let seek = 0; seek <= 100; seek++) {
    if (lookup[cents]) {
      return lookup[cents];
    }
    if (lookup[cents + seek]) {
      return lookup[cents + seek];
    }
    if (lookup[cents - seek]) {
      return lookup[cents - seek];
    }
  }
  return 'noteNotFoundError';
}

const freq2angle = (freq, root, equalDivisionOfAngle = true) => {
  if (equalDivisionOfAngle) {
    return 0.5 - (Math.log2(freq / root) % 1);
  } else {
    let normalizer = 1;
    if (freq < root) {
      normalizer = 0.5;
    } else if (freq > root * 2) {
      normalizer = 2;
    } else if (freq > root * 4) {
      normalizer = 4;
    } else if (freq > root * 8) {
      normalizer = 8;
    } else if (freq > root * 16) {
      normalizer = 16;
    } else if (freq > root * 32) {
      normalizer = 32;
    } else if (freq > root * 64) {
      normalizer = 64;
    }
    freq = freq / normalizer;
    return 0.5 - ((freq / root) % 1);
  }
};

const offText = (ctx, text = '0') => ctx.measureText(text).width;
const fillText = (ctx, text = '0', x, y, clear = true) => {
  clear
    ? ctx.clearRect(
        x - offText(ctx, text) / 1.5,
        y - offText(ctx, text) / 4,
        offText(ctx, text) * 1.25,
        offText(ctx, text) * 0.75,
      )
    : null;
  ctx.fillText(text, x - offText(ctx, text) / 2, y + offText(ctx, text) / 3);
};

function pitchwheel({
  haps,
  ctx,
  id,
  hapcircles = 1,
  circle = 0,
  root = 'auto',
  edo = 12,
  divisions = false, // alias to edo
  div = false, // alias to edo
  mode = 'flake', // polygon, flake or flakygon (both)
  labels = false, // numbers or letters
  label = false, // alias of labels
  edolabel = 0, // controls the alpha of the edo index label
  edolabels = false, // alias to edolabel
  customlabels = false, // false or must be an array
  degreelabel = true, // controls the alpha of the degree index label
  distance = 1.1,
  font = 'monocraft',
  textsize = 1.06,
  thickness = 4,
  lineweight = false, // alias to thickness
  lineJoin = 'round',
  linejoin = '', // alias to lineJoin
  hapradius = 7,
  dotsize = 7, // alias to hapradius
  margin = 'auto',
  padding = 0,
  exponential = false,
  glow = 0,
  autonote = true,
  dotalpha = 1 / 3,
  hapradiusx = 1,
  activedotrx = 1,
  clearrect = false,
  notelabel = false,
  notelabeldistance = 0.94,
  lineoctavediv = 0,
} = {}) {
  const connectdots = mode === 'polygon' || mode === 'both' || mode === 'flakygon';
  const centerlines = mode === 'flake' || mode === 'both' || mode === 'flakygon';
  const labelnumbers = label === 'numbers' || labels === 'numbers';
  const labelletters = label === 'letters' || labels === 'letters';
  edolabel = Number(edolabel);
  const w = ctx.canvas.width;
  if (dotsize || dotsize === 0) {
    hapradius = dotsize;
  }
  if (lineweight) {
    thickness = lineweight;
  }
  if (linejoin) {
    lineJoin = linejoin;
  }
  if (padding) {
    margin = padding;
  }
  if (margin === 'auto') {
    margin = ctx.canvas.width / 16;
  }
  if (divisions || div) {
    edo = divisions || div;
  }
  if (edolabels) {
    edolabel = edolabels;
  }
  if (activedotrx !== 1) {
    hapradiusx = activedotrx;
  }
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  const color = getTheme().foreground;

  const size = Math.min(w, h);
  const radius = size / 2 - thickness / 2 - hapradius - margin;
  const centerX = w / 2;
  const centerY = h / 2;

  if (id) {
    haps = haps.filter((hap) => hap.hasTag(id));
  }
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineJoin = lineJoin;
  lineJoin === 'round' ? (ctx.lineCap = 'round') : (ctx.lineCap = 'butt'); // shrink caps
  ctx.lineWidth = 1;

  edo = haps.length >= 1 && haps[0].value && haps[0].value.edo ? haps[0].value.edo : edo;
  root = haps.length >= 1 && haps[0].value && haps[0].value.root ? haps[0].value.root : root;
  // if root is auto look up root from scale
  if (root === 'auto') {
    root = haps.length >= 1 && haps[0].context && haps[0].context.scale ? haps[0].context.scale.split(' ')[0] : root;
    root = haps.length >= 1 && haps[0].context && haps[0].context.baseFreq ? haps[0].context.baseFreq : root;
  }
  // if root is a lettered string, lookup its freq value
  if (Number(root) != root) {
    root = midiNoteToFreq[root];
  }
  const degreeIndexes =
    haps.length >= 1 && haps[0].value && haps[0].value.degreeIndexes ? haps[0].value.degreeIndexes : null;
  const intLabels = haps.length >= 1 && haps[0].value && haps[0].value.intLabels ? haps[0].value.intLabels : null;
  const fontsize = String(radius ** (textsize * 0.6));
  ctx.font = fontsize + 'px ' + font;

  Array.from({ length: edo }, (_, i) => {
    const angle = freq2angle(root * Math.pow(2, i / edo), root, !exponential);
    const [x, y] = circlePos(centerX, centerY, radius, angle);
    let [xl, yl] = circlePos(centerX, centerY, radius * distance, angle);
    if (edolabel) {
      ctx.globalAlpha = edolabel;
      ctx.font = fontsize * 0.85 + 'px ' + font;
      if (Array.isArray(customlabels)) {
        i = customlabels[i];
      }
      fillText(ctx, i, xl, yl, clearrect);
    }
    if (notelabel) {
      let [xn, yn] = circlePos(centerX, centerY, radius * notelabeldistance, angle);
      const cents = Math.round((i * 1200) / edo);
      let nte = centsToNote(cents, root, edo === 12);
      ctx.globalAlpha = notelabel;
      for (let s in noteSymbolMap) {
        nte = nte.replaceAll(s, noteSymbolMap[s]);
      }
      ctx.font = fontsize * 0.8 + 'px ' + font;
      fillText(ctx, nte, xn, yn, clearrect);
    }
    ctx.beginPath();

    // Draw interval label for degree i when it exists:
    if (degreeIndexes === null || degreeIndexes.includes(i)) {
      ctx.globalAlpha = dotalpha;
      hapradius ? ctx.arc(x, y, hapradius, 0, 2 * Math.PI) : null;
      if (intLabels !== null) {
        const degree = degreeIndexes.indexOf(i);
        let intDegLabel = intLabels[degree];
        if (intDegLabel && degreelabel) {
          ctx.globalAlpha = dotalpha * 3;
          ctx.font = fontsize * 0.8 + 'px ' + font;
          fillText(ctx, intDegLabel, xl, yl, clearrect);
        }
      }
    } else {
      ctx.globalAlpha = dotalpha;
      ctx.arc(x, y, hapradius, 0, 2 * Math.PI);
    }
    ctx.fill();
  });
  ctx.stroke();

  let shape = [];
  haps.forEach((hap) => {
    let freq;
    try {
      freq = getFrequency(hap);
    } catch (err) {
      return;
    }
    let noteName;
    if (edo === 12 && autonote) {
      try {
        noteName = getPlayableNoteValue(hap);
      } catch (err) {
        return;
      }
    }
    const angle = freq2angle(freq, root, !exponential);
    const [x, y] = circlePos(centerX, centerY, radius, angle);
    const hapColor = hap.value.color || color;
    ctx.strokeStyle = hapColor;
    ctx.fillStyle = hapColor;
    const { velocity = 1, gain = 1 } = hap.value || {};
    const alpha = velocity * gain;
    ctx.globalAlpha = alpha;
    shape.push([x, y, angle, hapColor, alpha, freq, noteName]);
    ctx.beginPath();
    if (dotsize > 0) {
      ctx.globalAlpha = dotalpha;
      ctx.color = hapColor;
      ctx.arc(x, y, hapradius * hapradiusx, 0, 3 * Math.PI);
      ctx.fill();
      ctx.globalAlpha = alpha;
    }
    if (centerlines) {
      if (glow) {
        ctx.shadowColor = hapColor;
        ctx.shadowBlur = glow;
      }
      ctx.lineWidth = thickness;
      if (lineoctavediv !== 0 && edo === 12) {
        const midi = valueToMidi({ freq, noteName });
        const offFromC = midiOffsetFromC[root] || 0;
        let octave = (midi - offFromC) / 12;
        octave = octave < 1 ? 4 : octave;
        ctx.lineWidth = thickness / (octave * lineoctavediv);
      }
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  ctx.strokeStyle = color;

  if (shape.length) {
    shape = shape.sort((a, b) => a[2] - b[2]);
    ctx.beginPath();
    ctx.moveTo(shape[0][0], shape[0][1]);
    const shapeNoteMap = {};
    // make a map of {'A#':0...}
    shape.forEach(([x, y, angle, color, alpha, freq, noteName]) => {
      if (noteName && noteName.length > 0) {
        const noteLetter = noteName.split(/\d/g)[0];
        if (shapeNoteMap[noteLetter] === undefined) {
          shapeNoteMap[noteLetter] = 1;
        } else {
          shapeNoteMap[noteLetter] += 1;
        }
      }
    });
    shape
      .toReversed()
      .map(([x, y, angle, color, alpha, freq, noteName]) => {
        if (!noteName) {
          return [x, y, angle, color, alpha, freq, noteName];
        }
        const letter = noteName.split(/\d/g)[0];
        if (shapeNoteMap[letter] && shapeNoteMap[letter] > 1) {
          shapeNoteMap[letter] -= 1;
          return [x, y, angle, color, 0, freq, ' ']; // draw blank
        }
        return [x, y, angle, color, alpha, freq, noteName];
      })
      .forEach(([x, y, angle, color, alpha, freq, noteName]) => {
        if (glow) {
          ctx.shadowColor = color;
          ctx.shadowBlur = glow;
        }

        if (labels) {
          let [xl, yl] = circlePos(centerX, centerY, radius * distance + thickness / 4, angle);
          const size = String(radius ** ((textsize * 2) / 3));
          ctx.fillStyle = color;
          ctx.font = size + 'px ' + font;
          let i = (Math.log2(freq / root) * edo) % edo;
          if (labelnumbers) {
            i < 0 ? (i += 12) : null;
            let txt = i.toFixed(0);
            if (Array.isArray(customlabels)) {
              txt = customlabels[Number(txt)];
            }
            ctx.font = size / 1.8 + 'px ' + font;
            fillText(ctx, txt, xl, yl, false);
          }
          if (labelletters) {
            if (edolabels) {
              [xl, yl] = circlePos(centerX, centerY, radius * distance * 1.1 + thickness / 4, angle);
            } else {
              [xl, yl] = circlePos(centerX, centerY, radius * distance * 1.03 + thickness / 4, angle);
            }
            let cents = Math.round((i * 1200) / edo);
            while (cents < 0) {
              cents = cents + 1200;
            }
            if (noteName) {
              ctx.font = (size * 3) / 4 + 'px ' + font;
              for (let s in noteSymbolMap) {
                noteName = noteName.replaceAll(s, noteSymbolMap[s]);
              }
              fillText(ctx, noteName, xl, yl, false);
            } else {
              const nte = centsToNote(cents, root, edo === 12);
              fillText(ctx, nte, xl, yl, false);
            }
          }
        }
        if (connectdots) {
          ctx.strokeStyle = color;
          ctx.lineWidth = thickness;

          if (lineoctavediv !== 0 && edo === 12) {
            const midi = valueToMidi({ freq, noteName });
            const offFromC = midiOffsetFromC[root] || 0;
            let octave = (midi - offFromC) / 12;
            octave = octave < 1 ? 1 : octave;
            ctx.lineWidth = thickness / (octave * lineoctavediv);
          }
          ctx.globalAlpha = alpha;
          ctx.lineTo(x, y);
        }
      });
    ctx.lineTo(shape[0][0], shape[0][1]);
    ctx.stroke();
  }
  if (circle) {
    ctx.lineWidth = circle;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + thickness / 2, 0, 2 * Math.PI);
    ctx.stroke();
  }
  return;
}

/**
 * Renders a pitch circle to visualize frequencies within one octave
 * @name pitchwheel
 * @tags visualization
 *
 * @param {number} root: frequency (in Hz) of root note (if edoScale() is set, this is automatically set to the root note)
 * @param {string} root: string value of root note (e.g 'C2'/'G'/'F4', defaults to 'C')
 * @param {int} edo: dots will be draw at intervals of equal division of octave (defaults to 12)
 * @param {number/bool} label/labels: `'letters'` (show active note letter) or `'numbers'` (show n or i value of hap)
 * @param {number/bool} edolabel/edolabels: alpha (transparency) of edo labels from 0~1, default=0, if true, sets this to 1
 * @param {Array} customlabels: an array containing strings which edo label index will map to
 * @param {number/bool} degreelabel: alpha (transparency) of edo scale degree labels (see edoScale() for more information)
 * @param {number} distance: if non-zero, controls how far number labels are from the center (>1 => away from circle, default to 0)
 * @param {string} font: set font family of the labels (defaults to 'monocraft')
 * @param {number} textsize: controls the size factor of the text, in em (default 1.07)
 * @param {number/bool} circle: circumference radius (defaults to 0 or false)
 * @param {string} linejoin: `'round'` (line corners and caps are rounded) or 'miter' or 'bevel' (default 'round'; alias lineJoin)
 * @param {string} mode: `'polygon'` (lines rendered to join dots) or to `'flake'` (default, lines connected from center origin) or `'both'`
 * @param {number} thickness/lineweight: adjust line stroke width (in px; defaults to 3)
 * @param {number} dotsize/hapRadius: adjusts the size of dots along the circle (in px, defaults to 6; alias hapRadius)
 * @param {number} padding/margin: controls the padding surrouding the wheel, larger values -> smaller wheel (default: 'auto')
 * @param {bool} exponential: controls whether the next interval angle is based on actual frequency value (defaults to false -> equal division of intervals)
 * if set to true, the major 3rd will be exactly 90 deg and major 5th exactly 180 deg
 * @param {number/bool} glow: line shadow blur amount, default: 0
 * @param {number} dotalpha: transparency of dots from 0-1 (default 1/3 - edo degree labels will be 3x more opaque)
 * @param {number} hapradiusx/activedotrx: adjusts radius multiplier of active hap dots
 * @param {bool} clearrect: set to false to disable labels from clearing rectangle area before drawing (default: true)
 * @param {number/bool} notelabel: sets the alpha of static notation-based labels in addition to edolabels (default: 0)
 * @param {number} notelabeldistance: sets the distance of notation-based labels from the origin of circle (default: 0.94, inside circle)
 *
 * @example
 * n("0 .. 12").scale("C:chromatic")
 * .s('sawtooth')
 * .lpf(500)
 * ._pitchwheel({
 *   root: 'A',        // 0th note starts at A
 *   edo: 31,          // dots are equally divided into 31 intervals
 *   edolabels: 1/2,
 *   degreelabel: 2/3,
 *   circle: true,     // render circle to 1px
 *   padding: 200,     // shrink wheel to prevent overflow
 *   exponential: true,// intervals are rendered in natual exponential scale
 *   linejoin: 'round',
 *   thickness: 24,
 *   dotsize: 4,
 *   mode: 'polygon',
 * })
 */
Pattern.prototype.pitchwheel = function (options = {}) {
  let { ctx = getDrawContext(), id = 1 } = options;
  return this.tag(id).onPaint((_, time, haps) =>
    pitchwheel({
      ...options,
      time,
      ctx,
      haps: haps.filter((hap) => hap.isActive(time)),
      id,
    }),
  );
};
