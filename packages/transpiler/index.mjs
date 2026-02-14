import { evaluate as _evaluate } from '@strudel/core';
import { transpiler } from './transpiler.mjs';

export * from './transpiler.mjs';
export { registerWidgetType, getWidgetID } from './plugin-widgets.mjs';
export { registerLanguage } from './plugin-mini.mjs';
export const evaluate = (code, transpilerOptions) => _evaluate(code, transpiler, transpilerOptions);
