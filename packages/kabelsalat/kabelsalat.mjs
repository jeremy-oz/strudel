import { transpilerPlugin } from './transpiler-plugin.mjs';
import { kabelsalatEffect } from './superdough-effect.mjs';
import { kabelsalatSound } from './superdough-sound.mjs';
import { registerTranspilerPlugin } from '@strudel/transpiler';
import { registerSound, registerEffect } from '@strudel/webaudio';

registerTranspilerPlugin(transpilerPlugin);
registerEffect(kabelsalatEffect);

export const registerKabelsalatSounds = registerSound(
  'ks_brown',
  kabelsalatSound('brown', 'brown().fold(sine(0.2).range(0.1,1)).out()'),
);
registerSound(
  'ks_argmin',
  kabelsalatSound('argmin', 'argmin(saw(1), saw(3), saw(5)).mul(12).add(48).midinote().sine().out()'),
);
registerSound('ks_fold', kabelsalatSound('argmin', 'sine(sFreq).fold( sine(.5).range(0.2,4)).out()'));
registerSound(
  'ks_meow',
  kabelsalatSound(
    'meow',
    'impulse(1).adsr(.3,0,.3,.1).mul(saw(sFreq)).qbpf(tri(1).range(8000, 100), 10).lpf(2000).out()',
  ),
);
