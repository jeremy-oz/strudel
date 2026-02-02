// Block-based evaluation utilities

import { multiviewRangeFacet } from './multiview.mjs';

export function getBlockRegions(code) {
  const chars = code.split('');
  let i = 0,
    blanks = [],
    blockStart = 0,
    regions = [];
  while (i < chars.length) {
    const isBlank = chars[i] === '\n';
    if (isBlank) {
      blanks.push(i);
    } else if (chars[i].trim() !== '') {
      if (blanks.length > 1) {
        regions.push([blockStart, blanks[0]]);
        blockStart = i;
      }
      blanks = [];
    }
    i++;
  }
  regions.push([blockStart, blanks.length ? blanks[0] : i]);
  return regions;
}

export function getBlockAt(code, cursor) {
  const regions = getBlockRegions(code);
  for (const [start, end] of regions) {
    if (cursor >= start && cursor <= end) {
      return [start, end];
    }
  }
  return null;
}

export const evalBlock = (strudelMirror, view) => {
  const { state } = view;
  const { doc } = state;
  let offset = 0;
  let from = 0;
  let to = doc.length;
  let cursor = state.selection.main.head;
  // in multiview mode, you don't want block identification
  // to spill over between views
  const rangeView = state.facet(multiviewRangeFacet);
  if (rangeView) {
    from = offset = rangeView.from;
    to = rangeView.to;
    cursor = cursor - offset;
  }
  const code = doc.toString().slice(from, to);
  let range = getBlockAt(code, cursor);
  if (range) {
    let [a, b] = range;
    const block = code.slice(a, b);

    if (block) {
      // back to absolute block position
      a = a + offset;
      b = b + offset;
      range = [a, b];

      // Flash the block being evaluated
      strudelMirror.flash(200, { from: a, to: b }, view);
      strudelMirror.repl.evaluateBlock(block, true, { range });
    }
  }
  return true;
};
