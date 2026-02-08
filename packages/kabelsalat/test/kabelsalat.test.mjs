/*
transpiler.test.mjs - <short description TODO>
Copyright (C) 2022 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/transpiler/test/transpiler.test.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { describe, it, expect } from 'vitest';
import { transpiler, registerTranspilerPlugin } from '@strudel/transpiler';
import { transpilerPlugin } from '../transpiler-plugin.mjs';

registerTranspilerPlugin(transpilerPlugin);

const simple = { wrapAsync: false, addReturn: false, simpleLocs: true };

describe('kabelsalat transpiler plugin', () => {
  it('handles mini strings in K(...)', () => {
    expect(transpiler('K("bd sd")', simple).output).toEqual("worklet('kabelsalat', 'pat[0]', m('bd sd', 2));");
  });
  it('treats K(...) as kabelsalat', () => {
    expect(transpiler('K(1+2)', simple).output).toEqual("worklet('kabelsalat', '1 + 2');");
  });
  it('automatically calls functions in K(...)', () => {
    expect(transpiler('K(() => { return 1 + 2 })', simple).output).toEqual(
      "worklet('kabelsalat', '(() => {\\n    return 1 + 2\\n})()');",
    );
  });
  it('handles strudel S(...) inside kabelsalat K(...)', () => {
    expect(transpiler('K(S("bd".fast(4)))', simple).output).toEqual(
      "worklet('kabelsalat', 'pat[0]', m('bd', 4).fast(4));",
    );
  });
});
