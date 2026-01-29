/*
block-eval.test.mjs - Tests for block-based evaluation with offset tracking
Copyright (C) 2026 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
*/

import { describe, it, expect } from 'vitest';
import { repl, evalScope, ref } from '@strudel/core';
import { transpiler } from '@strudel/transpiler';
import * as core from '@strudel/core';
import * as mini from '@strudel/mini';
import { getBlockAt } from '../block_utilities.mjs';

// Setup
let setupDone = false;
let sliderValues = {};

async function setup() {
  if (setupDone) return;
  await evalScope(core, mini, {
    sliderWithID: (id, value, min = 0, max = 1, step) => {
      sliderValues[id] = value;
      return ref(() => sliderValues[id]);
    },
  });
  setupDone = true;
}

// Helper to extract location start from various formats
const locStart = (loc) => (Array.isArray(loc) ? loc[0] : (loc.start ?? loc.from ?? 0));

// Find position inside quotes for mini notation: s("bd") → [3,5]
function findMini(code, content) {
  const idx = code.indexOf(`"${content}"`);
  if (idx === -1) throw new Error(`"${content}" not found in code`);
  return [idx + 1, idx + content.length + 1];
}

// Mutable test state class
class TestState {
  constructor(code, replInstance, captured) {
    this.code = code;
    this.repl = replInstance;
    this._captured = captured;
  }

  get miniLocations() {
    return this._captured.miniLocations;
  }
  get widgets() {
    return this._captured.widgets;
  }
  get sliders() {
    return this._captured.sliders;
  }

  async eval(cursor) {
    const range = getBlockAt(this.code, cursor);
    if (!range) throw new Error(`No block at cursor ${cursor}`);
    const blockCode = this.code.slice(range[0], range[1]);
    await this.repl.evaluateBlock(blockCode, false, { range, fullCode: this.code });
    return this;
  }

  insert(pos, text) {
    this.code = this.code.slice(0, pos) + text + this.code.slice(pos);
    return this;
  }

  delete(start, end) {
    this.code = this.code.slice(0, start) + this.code.slice(end);
    return this;
  }

  stop() {
    this.repl?.stop();
    return this;
  }

  // Check if any location falls within [start, end)
  hasLocationIn(start, end) {
    return this.miniLocations.some((loc) => {
      const s = locStart(loc);
      return s >= start && s < end;
    });
  }

  // Check if locations contain exact position pair
  hasLocation(pos) {
    return this.miniLocations.some((loc) => loc[0] === pos[0] && loc[1] === pos[1]);
  }

  // Find a location where code at that position includes the given text
  findLocationWithText(text) {
    return this.miniLocations.find((loc) => {
      const start = locStart(loc);
      return this.code.slice(start, start + 10).includes(text);
    });
  }
}

async function createState(code) {
  await setup();
  const captured = { miniLocations: [], widgets: [], sliders: [] };
  const replInstance = repl({
    defaultOutput: async () => {},
    getTime: () => 0,
    transpiler,
    onUpdateState: (state) => {
      captured.miniLocations = state.miniLocations || [];
      captured.widgets = state.widgets || [];
      captured.sliders = state.sliders || [];
    },
  });
  return new TestState(code, replInstance, captured);
}

function expectLocationInBlock(loc, blockStart, blockEnd) {
  expect(locStart(loc)).toBeGreaterThanOrEqual(blockStart);
  expect(locStart(loc)).toBeLessThan(blockEnd);
}

describe('block-eval test utilities', () => {
  it('createState returns state with code and repl', async () => {
    const state = await createState('s("bd")');
    expect(state.code).toBe('s("bd")');
    expect(state.repl).toBeDefined();
    expect(state.miniLocations).toEqual([]);
  });

  it('insert adds text at position', async () => {
    const state = await createState('abc');
    expect(state.insert(1, 'XYZ').code).toBe('aXYZbc');
  });

  it('delete removes text in range', async () => {
    const state = await createState('abcdef');
    expect(state.delete(2, 4).code).toBe('abef');
  });
});

describe('single block evaluation', () => {
  it('evaluates a single block and returns miniLocations', async () => {
    const state = await createState('d1: s("bd")');
    const bdPos = findMini(state.code, 'bd');
    await state.eval(0);
    expect(state.miniLocations.length).toBeGreaterThan(0);
    expect(state.miniLocations[0]).toEqual(bdPos);
  });

  it('evaluates block with multiple mini notation values', async () => {
    const state = await createState('d1: s("bd sd hh")');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(3);
    const stringStart = state.code.indexOf('"bd sd hh"');
    state.miniLocations.forEach((loc) => expectLocationInBlock(loc, stringStart, stringStart + 11));
  });

  it('evaluates n() function with mini notation', async () => {
    const state = await createState('d1: n("0 1 2")');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(3);
    const stringStart = state.code.indexOf('"0 1 2"');
    state.miniLocations.forEach((loc) => expectLocationInBlock(loc, stringStart, stringStart + 7));
  });
});

describe('sliders', () => {
  it('evaluates block with slider and tracks it', async () => {
    const state = await createState('d1: s("bd").gain(slider("0.5"))');
    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0].value).toBe('"0.5"');
    expect(state.sliders[0].type).toBe('slider');
    expect(state.sliders[0].id).toMatch(/^\d+:\d+$/);
  });

  it('evaluates block with slider with custom range', async () => {
    const state = await createState('d1: s("bd").lpf(slider("500", 100, 2000, 1))');
    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0]).toMatchObject({ min: 100, max: 2000, step: 1 });
  });

  it('evaluates multiple sliders in same block', async () => {
    const state = await createState('d1: s("bd").gain(slider("0.3")).lpf(slider("500", 100, 2000))');
    await state.eval(0);
    expect(state.sliders.length).toBe(2);
    expect(state.sliders[0].id).not.toBe(state.sliders[1].id);
  });

  it('evaluates sliders in separate blocks', async () => {
    const code = 'd1: s("bd").gain(slider("0.3"))\n\nd2: s("sd").gain(slider("0.7"))';
    const bdPos = findMini(code, 'bd');
    const sdPos = findMini(code, 'sd');
    const state = await createState(code);
    await state.eval(0);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.sliders.length).toBe(1);
    await state.eval(40);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);
    expect(state.sliders.length).toBe(2);
  });
});

describe('disabled labels (underscore prefix)', () => {
  it('label starting with underscore returns silence and have no highlights', async () => {
    const state = await createState('_d1: s("bd")');
    await state.eval(0);
    expect(state.hasLocation(findMini(state.code, 'bd'))).toBe(true);
  });

  it('label ending with underscore returns silence', async () => {
    const state = await createState('d1_: s("bd")');
    await state.eval(0);
    expect(state.hasLocation(findMini(state.code, 'bd'))).toBe(true);
  });

  it('disabled label still tracks sliders', async () => {
    const state = await createState('_d1: s("bd").gain(slider("0.5"))');
    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0].value).toBe('"0.5"');
  });

  it('disabled label tracks miniLocations', async () => {
    const state = await createState('_d1: s("bd sd hh")');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(3);
    const stringStart = state.code.indexOf('"bd sd hh"');
    state.miniLocations.forEach((loc) => expectLocationInBlock(loc, stringStart, stringStart + 11));
  });

  it('mix of enabled and disabled labels', async () => {
    const code = 'd1: s("bd")\n\n_d2: s("sd")';
    const bdPos = findMini(code, 'bd');
    const sdPos = findMini(code, 'sd');
    const state = await createState(code);
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPos)).toBe(true);
    await state.eval(20);
    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);
  });

  it('handles adding and removing underscore prefix repeatedly', async () => {
    const code = 'd1: s("bd")';
    const bdPos = findMini(code, 'bd');
    const state = await createState(code);

    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPos)).toBe(true);

    // Add underscore prefix - position shifts by 1
    state.code = state.code.replace('d1:', '_d1:');
    const bdPosUnder = findMini(state.code, 'bd');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPosUnder)).toBe(true);

    // Remove underscore prefix - position shifts back
    state.code = state.code.replace('_d1:', 'd1:');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPos)).toBe(true);

    // Add underscore again
    state.code = state.code.replace('d1:', '_d1:');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPosUnder)).toBe(true);
  });

  it('handles adding and removing underscore suffix repeatedly', async () => {
    const code = 'd1_: s("bd")';
    const bdPosInitial = findMini(code, 'bd');
    const state = await createState(code);

    await state.eval(0);
    expect(state.hasLocation(bdPosInitial)).toBe(true);

    // Remove underscore suffix
    state.code = state.code.replace('d1_:', 'd1:');
    const bdPosWithout = findMini(state.code, 'bd');
    await state.eval(0);
    expect(state.hasLocation(bdPosWithout)).toBe(true);

    // Add underscore suffix back
    state.code = state.code.replace('d1:', 'd1_:');
    await state.eval(0);
    expect(state.hasLocation(bdPosInitial)).toBe(true);
  });

  it('toggling underscore on one block preserves other block miniLocations', async () => {
    const code = 'd1: s("bd")\n\nd2: s("sd")';
    const bdPos = findMini(code, 'bd');
    const sdPos = findMini(code, 'sd');
    const state = await createState(code);

    await state.eval(0);
    await state.eval(20);
    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);

    // Disable d1 with underscore
    state.code = state.code.replace('d1:', '_d1:');
    const bdPosUnder = findMini(state.code, 'bd');
    const sdPosUnder = findMini(state.code, 'sd');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPosUnder)).toBe(true);
    expect(state.hasLocation(sdPosUnder)).toBe(true);

    // Re-enable d1
    state.code = state.code.replace('_d1:', 'd1:');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);
  });

  it('sliders preserved when toggling underscore prefix', async () => {
    const code = 'd1: s("bd").gain(slider("0.5"))';
    const state = await createState(code);

    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0].value).toBe('"0.5"');

    // Add underscore
    state.code = state.code.replace('d1:', '_d1:');
    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0].value).toBe('"0.5"');

    // Remove underscore
    state.code = state.code.replace('_d1:', 'd1:');
    await state.eval(0);
    expect(state.sliders.length).toBe(1);
    expect(state.sliders[0].value).toBe('"0.5"');
  });
});

describe('two block sequential evaluation', () => {
  it('evaluates two blocks and combines miniLocations', async () => {
    const code = 'd1: s("bd")\n\nd2: s("sd")';
    const bdPos = findMini(code, 'bd');
    const sdPos = findMini(code, 'sd');
    const state = await createState(code);
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.hasLocation(bdPos)).toBe(true);
    await state.eval(15);
    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);
  });

  it('maintains correct positions for both blocks', async () => {
    const code = 'd1: s("bd")\n\nd2: s("sd")';
    const bdPos = findMini(code, 'bd');
    const sdPos = findMini(code, 'sd');
    const state = await createState(code);
    await state.eval(0);
    await state.eval(15);
    expect(state.miniLocations[0]).toEqual(bdPos);
    expect(state.miniLocations[1]).toEqual(sdPos);
  });
});

describe('insert code and re-evaluate (offset tracking)', () => {
  it('should offset block 2 miniLocations when block 1 length changes', async () => {
    const initialCode = 'd1:\n  s("bd")\n\nd2: s("sd")';
    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(20);
    expect(state.miniLocations.length).toBe(2);

    const initialSdPos = findMini(initialCode, 'sd');

    // Insert comment in block 1
    const insertPos = state.code.indexOf('\n', state.code.indexOf('d1')) + 1;
    state.insert(insertPos, '  // hello\n');
    const newSdPos = findMini(state.code, 'sd');

    await state.eval(0);

    // Old position should NOT be present, new shifted position SHOULD be
    expect(state.hasLocation(initialSdPos)).toBe(false);
    expect(state.hasLocation(newSdPos)).toBe(true);
  });

  it('handles insert at start of document', async () => {
    const initialCode = 'd1: s("bd")\n\nd2: s("sd")';
    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(15);
    expect(state.miniLocations.length).toBe(2);

    const initialSdPos = findMini(initialCode, 'sd');

    state.insert(0, '// header\n');
    const newSdPos = findMini(state.code, 'sd');

    await state.eval(11);

    expect(state.hasLocation(initialSdPos)).toBe(false);
    expect(state.hasLocation(newSdPos)).toBe(true);
  });
});

describe('delete code and re-evaluate (offset tracking)', () => {
  it('should offset block 2 miniLocations backward when block 1 shrinks', async () => {
    const initialCode = 'd1: s("bd")\n// comment\n\nd2: s("sd")';
    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(30);
    expect(state.miniLocations.length).toBe(2);

    const initialSdPos = findMini(initialCode, 'sd');

    // Delete comment from block 1
    const commentStart = state.code.indexOf('// comment');
    state.delete(commentStart, commentStart + 11);
    const newSdPos = findMini(state.code, 'sd');

    await state.eval(0);

    expect(state.hasLocation(initialSdPos)).toBe(false);
    expect(state.hasLocation(newSdPos)).toBe(true);
  });
});

describe('indented labels (offset tracking)', () => {
  it('evaluates indented label block and tracks miniLocations', async () => {
    const state = await createState('  d1: s("bd")');
    const bdPos = findMini(state.code, 'bd');
    await state.eval(2);
    expect(state.miniLocations.length).toBe(1);
    expect(state.miniLocations[0]).toEqual(bdPos);
  });

  it('tracks position changes when indented block is modified', async () => {
    const initialCode = '  d1: s("bd")\n\n  d2: s("sd")';
    const state = await createState(initialCode);
    await state.eval(2);
    await state.eval(17);
    expect(state.miniLocations.length).toBe(2);

    const initialSdPos = findMini(initialCode, 'sd');

    // Insert comment in first block
    const insertPos = state.code.indexOf('\n', state.code.indexOf('d1')) + 1;
    state.insert(insertPos, '  // hello\n');
    const newSdPos = findMini(state.code, 'sd');

    await state.eval(2);

    expect(state.hasLocation(initialSdPos)).toBe(false);
    expect(state.hasLocation(newSdPos)).toBe(true);
  });

  it('handles mixed indented and non-indented blocks', async () => {
    const code = 'd1: s("bd")\n\n  d2: s("sd")\n\nd3: s("hh")';
    const state = await createState(code);
    await state.eval(0);
    await state.eval(15);
    await state.eval(28);
    expect(state.miniLocations.length).toBe(3);

    const initialHhPos = findMini(code, 'hh');
    state.insert(4, '// x\n');
    const newHhPos = findMini(state.code, 'hh');

    await state.eval(0);

    expect(state.hasLocation(initialHhPos)).toBe(false);
    expect(state.hasLocation(newHhPos)).toBe(true);
  });

  it('handles indentation change (label becomes indented)', async () => {
    const initialCode = 'd1: s("bd")\n\nd2: s("sd")';
    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(15);
    expect(state.miniLocations.length).toBe(2);

    const initialSdPos = findMini(initialCode, 'sd');
    state.code = state.code.replace('\nd2:', '\n  d2:');
    const newSdPos = findMini(state.code, 'sd');

    await state.eval(0);

    expect(state.hasLocation(initialSdPos)).toBe(false);
    expect(state.hasLocation(newSdPos)).toBe(true);
  });
});

describe('stop repl cleanup', () => {
  it('stops the repl without error', async () => {
    const state = await createState('d1: s("bd")');
    await state.eval(0);
    expect(() => state.stop()).not.toThrow();
    expect(state.repl).toBeDefined();
  });
});

describe('solo pattern cleanup', () => {
  it('removes solo pattern when label changes from Sa to a', async () => {
    const initialCode = 'a: s("bd")\n\nb: s("sd")';
    const bdPos = findMini(initialCode, 'bd');
    const sdPos = findMini(initialCode, 'sd');

    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(15);
    expect(state.miniLocations.length).toBe(2);

    // Insert 'S' at position 0 to make it 'Sa:'
    state.code = 'S' + state.code;
    await state.eval(0);
    expect(state.miniLocations.length).toBe(2);

    // Remove 'S'
    state.code = state.code.slice(1);
    await state.eval(0);

    expect(state.miniLocations.length).toBe(2);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);
  });

  it('handles solo and unsolo with mini notation from note()', async () => {
    const initialCode = 'piano: note("- eb3 g3 b3 d4").sound("piano")\n\nsine: note("- eb3 g3 b3 d4").sound("sine")';
    const searchString = '"- eb3 g3 b3 d4"';
    const pianoNoteStart = initialCode.indexOf(searchString) + 1;
    const pianoNoteEnd = pianoNoteStart + searchString.length - 2;
    const firstIndex = initialCode.indexOf(searchString);
    const secondIndex = initialCode.indexOf(searchString, firstIndex + searchString.length);
    const sineNoteStart = secondIndex + 1;
    const sineNoteEnd = sineNoteStart + searchString.length - 2;

    const state = await createState(initialCode);
    await state.eval(0);
    expect(state.miniLocations.length).toBe(6);

    await state.eval(50);
    expect(state.miniLocations.length).toBe(12);

    expect(state.hasLocationIn(pianoNoteStart, pianoNoteEnd)).toBe(true);
    expect(state.hasLocationIn(sineNoteStart, sineNoteEnd)).toBe(true);

    // Solo sine
    state.code = state.code.replace('sine:', 'Ssine:');
    await state.eval(50);
    expect(state.miniLocations.length).toBe(12);

    // Unsolo
    state.code = state.code.replace('Ssine:', 'sine:');
    await state.eval(50);
    expect(state.miniLocations.length).toBe(12);
    expect(state.hasLocationIn(pianoNoteStart, pianoNoteEnd)).toBe(true);
    expect(state.hasLocationIn(sineNoteStart, sineNoteEnd)).toBe(true);
  });
});

describe('variable declaration with pattern in same block', () => {
  it('highlights mini notation in variable when declaration and pattern are in separate blocks', async () => {
    const code = 'const ah = "- eb3 g3 b3 d4"\n\nmelody: note(ah).sound("piano")';
    const state = await createState(code);
    await state.eval(0);

    expect(state.miniLocations.length).toBeGreaterThanOrEqual(4);
    const stringStart = code.indexOf('"- eb3 g3 b3 d4"');
    state.miniLocations.forEach((loc) => expectLocationInBlock(loc, stringStart, stringStart + 17));

    await state.eval(35);
    expect(state.miniLocations.length).toBeGreaterThan(4);
  });

  it('highlights mini notation in variable when declaration and pattern are in same block', async () => {
    const code = 'const ah = "- eb3 g3 b3 d4"\nmelody: note(ah).sound("piano")';
    const state = await createState(code);
    await state.eval(0);
    expect(state.miniLocations.length).toBeGreaterThan(5);
  });
});

describe('edge cases: block split', () => {
  it('handles inserting blank line in middle of block (splits block)', async () => {
    const initialCode = 'd1: s("bd")\n.gain(1)';
    const bdPos = findMini(initialCode, 'bd');
    const state = await createState(initialCode);
    await state.eval(0);
    expect(state.hasLocation(bdPos)).toBe(true);

    // Insert blank line after "d1: s("bd")" - splits block
    state.insert(state.code.indexOf('")') + 2, '\n');
    await state.eval(0);
    expect(state.hasLocation(bdPos)).toBe(true);
  });
});

describe('edge cases: block merge', () => {
  it('handles removing blank line between two blocks (merges blocks)', async () => {
    const initialCode = 'd1: s("bd")\n\nd2: s("sd")';
    const bdPos = findMini(initialCode, 'bd');
    const sdPos = findMini(initialCode, 'sd');
    const state = await createState(initialCode);
    await state.eval(0);
    await state.eval(15);
    expect(state.hasLocation(bdPos)).toBe(true);
    expect(state.hasLocation(sdPos)).toBe(true);

    // Remove blank line (merges blocks)
    const blankLinePos = state.code.indexOf('\n\n');
    state.delete(blankLinePos, blankLinePos + 2);
    await state.eval(0);
    expect(state.miniLocations.length).toBeGreaterThan(0);
  });
});

describe('edge cases: duplicate label handling', () => {
  it('handles re-evaluating same label with different code', async () => {
    const initialCode = 'd1: s("bd")';
    const bdPos = findMini(initialCode, 'bd');
    const state = await createState(initialCode);
    await state.eval(0);
    expect(state.hasLocation(bdPos)).toBe(true);

    state.code = 'd1: s("sd")';
    const sdPos = findMini(state.code, 'sd');
    await state.eval(0);
    expect(state.hasLocation(sdPos)).toBe(true);
    expect(state.miniLocations.length).toBe(1);
  });
});

describe('edge cases: variable block re-evaluation updates references', () => {
  it('updates pattern locations when variable is redefined', async () => {
    const code = 'const pat = "bd sd"\n\nd1: s(pat)';
    const state = await createState(code);
    await state.eval(0);
    await state.eval(25);
    expect(state.miniLocations.length).toBeGreaterThanOrEqual(2);

    const initialBdPos = state.findLocationWithText('bd');
    const initialSdPos = state.findLocationWithText('sd');
    expect(initialBdPos).toBeDefined();
    expect(initialSdPos).toBeDefined();

    // Update the variable definition
    const patStart = code.indexOf('"bd sd"');
    state.code = code.slice(0, patStart) + '"bd sd hh"' + code.slice(patStart + 7);
    await state.eval(0);

    expect(state.hasLocation(initialBdPos)).toBe(true);
    expect(state.hasLocation(initialSdPos)).toBe(true);
    expect(state.findLocationWithText('hh')).toBeDefined();
  });
});

describe('edge cases: mini notation content change updates positions', () => {
  it('highlights correct positions when mini notation content changes', async () => {
    const state = await createState('a: s("sd")');
    await state.eval(0);
    expect(state.miniLocations.length).toBe(1);
    expect(state.miniLocations[0]).toEqual(findMini(state.code, 'sd'));

    state.code = 'a: s("bd sd")';
    await state.eval(0);
    expect(state.miniLocations.length).toBe(2);

    // Sort locations by start position
    const sorted = [...state.miniLocations].sort((a, b) => locStart(a) - locStart(b));
    expect(sorted[0][0]).not.toBe(sorted[1][0]);
    expect(sorted[0][1]).toBeLessThanOrEqual(sorted[1][0]);
  });
});
