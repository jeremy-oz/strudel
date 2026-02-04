import { transpilerPlugin } from './transpiler-plugin.mjs';
import { registerTranspilerPlugin } from '@strudel/transpiler';

registerTranspilerPlugin(transpilerPlugin);

const kabelsalatWorkletDependencies = {
  UGENS: new URL('@kabelsalat/lib/src/ugens.js', import.meta.url).href,
};

export const getWorkletDependencies = async () => {
  return Object.fromEntries(
    await Promise.all(
      Object.entries(kabelsalatWorkletDependencies).map(async ([k, v]) => { return [k, { ... (await import(/* @vite-ignore */v))}]})
    )
  );
}


