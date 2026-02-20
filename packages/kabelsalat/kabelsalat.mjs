import { kabelsalatEffect } from './superdough-effect.mjs';
import { onTriggerKabelsalat } from './superdough-sound.mjs';
import { registerSound, registerEffect } from '@strudel/webaudio';

registerEffect(kabelsalatEffect);

registerSound(
  'ks_meow',
  onTriggerKabelsalat('impulse(1).adsr(.3,0,.3,.1).mul(saw(sFreq)).qbpf(tri(1).range(8000, 100), 10).lpf(2000).out()'),
  { type: 'synth', prebake: true },
);
