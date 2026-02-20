import * as strudel from '@strudel/core';
import { registerWorklet } from '@strudel/webaudio';

import workletsUrl from './generic-processor-worklet.mjs?audioworklet';
registerWorklet(workletsUrl);

const { Pattern, pure, curry, reify } = strudel;

const _asArrayPattern = (pats) => {
  const pack = (...xs) => xs;
  let acc = pure(curry(pack, null, pats.length));
  for (const p of pats) acc = acc.appLeft(p);
  return acc;
};

/**
 * Creates a worklet effect. Typically derived by writing K(...) in the REPL which will parse
 * Kabelsalat code.
 *
 * @name worklet
 * @param {string} backend backend that should be invoked to interpret the content of src
 * @param {string} src Source code used to build the worklet update function
 * @param {...number | ...Pattern} inputs Worklet inputs
 * @memberof Pattern
 * @returns Pattern
 * @noAutocomplete
 */
Pattern.prototype.worklet = function (backend, src, ...inputs) {
  inputs = inputs.map(reify);
  return this.outerBind((v) => {
    return _asArrayPattern(inputs).withValue((vInput) => {
      const currInputs = v.workletInputs ?? [];
      return { ...v, workletBackend: backend, workletSrc: src, workletInputs: currInputs.concat(vInput) };
    });
  });
};

export const worklet = (...args) => pure({}).worklet(...args);
