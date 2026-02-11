import { Pattern, midiToFreq, getFrequency } from '@strudel/core';
import { getTheme, getDrawContext } from './draw.mjs';

const c = midiToFreq(36);

const circlePos = (cx, cy, radius, angle) => {
  angle = angle * Math.PI * 2;
  const x = Math.sin(angle) * radius + cx;
  const y = Math.cos(angle) * radius + cy;
  return [x, y];
};

// centsToNote is based on 31edo, which contains all 12edo notes
// as this is an approximation, please only use this for visualization/closest match only
// ◃ = half-flat; ‡ = half-sharp
const centsToNote = {
  0: 'A',
  39: 'A‡',
  77: 'A♯',
  116: 'B♭',
  155: 'B◃',
  194: 'B',
  232: 'B‡',
  271: 'B♯',
  310: 'C',
  348: 'C‡',
  387: 'C♯',
  426: 'D♭',
  465: 'D◃',
  503: 'D',
  542: 'D‡',
  581: 'D♯',
  619: 'E♭',
  // 658:
  // 697:
  // 735:
  // 774:
  // 813:
  // 852:
  // 890:
  // 929:
  // 968:
  // 1006:
  // 1045:
  // 1084:
  // 1123:
  // 1162:
};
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

export function pitchwheel({
  haps,
  ctx,
  id,
  hapcircles = 1,
  circle = 0,
  edo = 12,
  labels = 0,
  root = c,
  thickness = 3,
  lineJoin = 'round',
  linejoin = '',
  hapRadius = 6,
  dotsize = 0,
  mode = 'flake',
  margin = 'auto',
  padding = 0,
  exponential = false,
  glow = 0,
} = {}) {
  const connectdots = mode === 'polygon';
  const centerlines = mode === 'flake';
  const w = ctx.canvas.width;
  if (dotsize) {
    hapRadius = dotsize;
  }
  if (linejoin) {
    lineJoin = linejoin;
  }
  if (padding) {
    margin = padding;
  }
  if (margin === 'auto') {
    margin = ctx.canvas.width / 10;
  }
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  const color = getTheme().foreground;

  const size = Math.min(w, h);
  const radius = size / 2 - thickness / 2 - hapRadius - margin;
  const centerX = w / 2;
  const centerY = h / 2;

  if (id) {
    haps = haps.filter((hap) => hap.hasTag(id));
  }
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineJoin = lineJoin;
  lineJoin === 'round' ? (ctx.lineCap = 'round') : (ctx.lineCap = 'square'); // match line join style
  ctx.globalAlpha = 1;
  ctx.lineWidth = thickness;

  if (circle) {
    ctx.lineWidth = circle;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.stroke();
  }

  if (edo) {
    edo = haps.length >= 1 && haps[0].value && haps[0].value.edo ? haps[0].value.edo : edo;
    root = haps.length >= 1 && haps[0].value && haps[0].value.root ? haps[0].value.root : root;
    const degreeIndexes =
      haps.length >= 1 && haps[0].value && haps[0].value.degreeIndexes ? haps[0].value.degreeIndexes : null;
    const intLabels = haps.length >= 1 && haps[0].value && haps[0].value.intLabels ? haps[0].value.intLabels : null;
    const size = String(radius ** (textsize * 0.6));
    ctx.font = size + 'px ' + font;
    const label = `${edo} EDO`;
    // Draw EDO label:
    ctx.fillText(label, centerX + radius - ctx.measureText(label).width + 15, centerY + radius);
    Array.from({ length: edo }, (_, i) => {
      const angle = freq2angle(root * Math.pow(2, i / edo), root, !exponential);
      const [x, y] = circlePos(centerX, centerY, radius, angle);
      if (labels) {
        const [xl, yl] = circlePos(centerX, centerY, radius * labels, angle);
        const textSize = String(radius ** 0.6);
        ctx.font = textSize + 'px monocraft';
        ctx.fillText(i, xl - textSize / 1.7, yl + textSize / 3);
      }
      ctx.beginPath();
      // Draw interval label for degree i when it exists:
      if (degreeIndexes === null || degreeIndexes.includes(i)) {
        ctx.globalAlpha = 1;
        ctx.arc(x, y, hapRadius, 0, 2 * Math.PI);
        if (intLabels !== null) {
          const degree = degreeIndexes.indexOf(i);
          if (intLabels[degree]) {
            if (angle < 0.32 && angle > 0.125) {
              ctx.fillText(intLabels[degree], x - 34, y);
            } else {
              if (angle < 0.1 && angle > -1.125) {
                ctx.fillText(intLabels[degree], x - 7, y - 12);
              } else {
                ctx.fillText(intLabels[degree], x + 9, y);
              }
            }
          }
        }
      } else {
        ctx.globalAlpha = edolabels;
        ctx.arc(x, y, hapRadius, 0, 2 * Math.PI);
      }
      ctx.fill();
    });
    ctx.stroke();
  }

  let shape = [];
  ctx.lineWidth = hapRadius;
  haps.forEach((hap) => {
    let freq;
    try {
      freq = getFrequency(hap);
    } catch (err) {
      return;
    }
    const angle = freq2angle(freq, root, !exponential);
    const [x, y] = circlePos(centerX, centerY, radius, angle);
    const hapColor = hap.value.color || color;
    ctx.strokeStyle = hapColor;
    ctx.fillStyle = hapColor;
    const { velocity = 1, gain = 1 } = hap.value || {};
    const alpha = velocity * gain;
    ctx.globalAlpha = alpha;
    shape.push([x, y, angle, hapColor, alpha, freq]);
    ctx.beginPath();
    if (hapcircles) {
      ctx.moveTo(x + hapRadius, y);
      ctx.arc(x, y, hapRadius, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (centerlines) {
      if (glow) {
        ctx.shadowColor = hapColor;
        ctx.shadowBlur = glow;
      }
      ctx.lineWidth = thickness;
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  ctx.strokeStyle = color;
  ctx.globalAlpha = 1;

  if (connectdots && shape.length) {
    shape = shape.sort((a, b) => a[2] - b[2]);
    ctx.beginPath();
    ctx.moveTo(shape[0][0], shape[0][1]);
    shape.forEach(([x, y, angle, color, alpha, freq]) => {
      if (glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = glow;
      }
      if (labels) {
        let roffset = 1;
        if (freq > root * 2) {
          roffset = 1.1;
        }
        if (freq > root * 4) {
          roffset = 1.2;
        }
        const [xl, yl] = circlePos(centerX, centerY, radius * labels * roffset, angle);
        const textSize = String(radius ** 0.6);
        ctx.fillStyle = color;
        ctx.font = textSize + 'px monocraft';
        const i = Math.log2(freq / root) * edo;
        ctx.fillText(i.toFixed(0), xl - textSize / 1.7, yl + textSize / 3 - roffset ** 10);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.globalAlpha = alpha;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(shape[0][0], shape[0][1]);
    ctx.stroke();
  }
  return;
}

/**
 * Renders a pitch circle to visualize frequencies within one octave
 * @name pitchwheel
 * @tags visualization
 * @param {string} linejoin: `'round'` (line corners and caps are rounded) or 'miter' or 'bevel' (default 'round'; alias lineJoin)
 * @param {number} circle: circumference radius (defaults to 0)
 * @param {int} edo: dots will be draw at intervals of equal division of octave (defaults to 12)
 * @param {string} root: frequency of root note, (defaults to 65.4, which is note c)
 * @param {number} thickness: adjust line stroke width (in px; defaults to 3)
 * @param {number} dotsize: adjusts the size of dots along the circle (in px, defaults to 6; alias hapRadius)
 * @param {string} mode: `'polygon'` (lines rendered to join dots) or `'flake'` (lines connected to center)
 * @param {number} padding: controls the padding surrouding the wheel, larger values -> smaller wheel (alias margin)
 * @param {number} exponential: controls whether the next interval angle is based on actual frequency value (defaults to false -> equal division of intervals)
 * @param {number} exponential: if set to true, the major 3rd will be exactly 90 deg and major 5th exactly 180 deg
 * @param {bool} hapcircles: when edo is not set, controls whether dots are drawn around the pitchwhell (default = true)
 * @param {number} glow: line shadow blur amount, default 0
 * @param {number} labels: if non-zero, controls how far number labels are from the center (>1 => away from circle, default to 0)
 *
 * @example
 * n("0 .. 12").scale("C:chromatic")
 * .s('sawtooth')
 * .lpf(500)
 * .pitchwheel({
 *   root: 440,        // 0th note starts at A
 *   edo: 31,          // dots are equally divided into 31 intervals
 *   circle: true,     // equivalent to 1(px)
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
