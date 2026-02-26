/*
controls.test.mjs - <short description TODO>
Copyright (C) 2023 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/core/test/controls.test.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { s, pan, getControlName, note } from '../controls.mjs';
import { mini, minify } from '../../mini/mini.mjs';
import { describe, it, expect } from 'vitest';
import Fraction from '../fraction.mjs';
import { ALIGNMENT_KEYS } from '../pattern.mjs';

describe('controls', () => {
  it('should support controls', () => {
    expect(s('bd').firstCycleValues).toEqual([{ s: 'bd' }]);
  });
  it('should support compound controls', () => {
    expect(s(mini('bd:3')).firstCycleValues).toEqual([{ s: 'bd', n: 3 }]);
    expect(s(mini('bd:3 sd:4:1.4')).firstCycleValues).toEqual([
      { s: 'bd', n: 3 },
      { s: 'sd', n: 4, gain: 1.4 },
    ]);
  });
  it('should support ignore extra elements in compound controls', () => {
    expect(s(mini('bd:3:0.4 sd:4:0.5:3:17')).firstCycleValues).toEqual([
      { s: 'bd', n: 3, gain: 0.4 },
      { s: 'sd', n: 4, gain: 0.5 },
    ]);
  });
  it('should support nested controls', () => {
    expect(s(mini('bd').pan(1)).firstCycleValues).toEqual([{ s: 'bd', pan: 1 }]);
    expect(s(mini('bd:1').pan(1)).firstCycleValues).toEqual([{ s: 'bd', n: 1, pan: 1 }]);
  });
  it('preserves step count of the left pattern', () => {
    expect(s(mini('bd cp mt').pan(mini('1 2 3 4')))._steps).toEqual(Fraction(3));
  });
  it('preserves step count of the right pattern for .out', () => {
    expect(s(mini('bd cp mt').set.out(pan(mini('1 2 3 4'))))._steps).toEqual(Fraction(4));
  });
  it('combines step count of the pattern for .mix as lcm', () => {
    expect(s(mini('bd cp mt').set.mix(pan(mini('1 2 3 4'))))._steps).toEqual(Fraction(12));
  });
  it('finds control name by alias', () => {
    expect(getControlName('lpf')).toEqual('cutoff');
    expect(getControlName('cutoff')).toEqual('cutoff');
  });
});
describe('control alignments', () => {
  it('works the same with note.in and .set.in(note', () => {
    expect(
      minify(note('0 1 2'))
        .set.in(note(minify('10 20')))
        .add(note(30))
        .firstCycle(),
    ).toEqual(minify(note('0 1 2')).note.in(minify('10 20')).add(note(30)).firstCycle());
  });
  it('works the same with note.out and .set.out(note', () => {
    expect(
      minify(note('0 1 2'))
        .set.out(note(minify('10 20')))
        .add(note(30))
        .firstCycle(),
    ).toEqual(minify(note('0 1 2')).note.out(minify('10 20')).add(note(30)).firstCycle());
  });
  it('works the same with note.mix and .set.mix(note', () => {
    expect(
      minify(note('0 1 2'))
        .set.mix(note(minify('10 20')))
        .add(note(30))
        .firstCycle(),
    ).toEqual(minify(note('0 1 2')).note.mix(minify('10 20')).add(note(30)).firstCycle());
  });
  it('works the same with note.reset and .set.reset(note', () => {
    expect(
      minify(note('<[0 1 2] [3 4 5]>'))
        .set.reset(note(minify('10 [20 30]')))
        .mul(note(2)).firstCycleValues,
    ).toEqual(minify(note('<[0 1 32] [3 4 5]>')).note.reset(minify('10 [20 30]')).mul(note(2)).firstCycleValues);
  });
  it('works the same with note.restart and .set.restart(note', () => {
    expect(
      minify(note('<[0 1 2] [3 4 5]>'))
        .set.restart(note(minify('10 [20 30]')))
        .mul(note(2)).firstCycleValues,
    ).toEqual(minify(note('<[0 1 32] [3 4 5]>')).note.restart(minify('10 [20 30]')).mul(note(2)).firstCycleValues);
  });
  it('works the same with note.squeeze and .set.squeeze(note', () => {
    expect(
      minify(note('0 1 2'))
        .set.squeeze(note(minify('10 20')))
        .add(note(30))
        .firstCycle(),
    ).toEqual(minify(note('0 1 2')).note.squeeze(minify('10 20')).add(note(30)).firstCycle());
  });
  it('works the same with note.squeezeout and .set.squeezeout(note', () => {
    expect(
      minify(note('0 1 2'))
        .set.squeezeout(note(minify('10 20')))
        .add(note(30))
        .firstCycle(),
    ).toEqual(minify(note('0 1 2')).note.squeezeout(minify('10 20')).add(note(30)).firstCycle());
  });
});
