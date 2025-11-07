/*
yaxu.mjs - <short description TODO>
Copyright (C) 2025 Alex McLean
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { signal } from './signal.mjs';
import { register } from './pattern.mjs';

export const playFor = (n) => signal((t) => t.gte(0) && t.lt(n));

export const first = playFor(1);

const cyclestate = (window.cyclestate ??= { i: 0, timeline: true, jog: 0 });

// taps per cycle
let tps = 4;
let jogDisableUntil = 0;

// **TODO**
// Buttons:

// [x] Jog wheel - skip forward/backward
// [x] encoder near jog - fine adjust tempo
// * Click jog wheel - reset skip to 0

// * Reset taps
// * Tap tempo with running average

// * Play last cycle
// * Play current cycle
// * Play next cycle

// * Play next cycle, with tempo from last tap (or running average?)
// * Play last cycle, with tempo from last tap (or running

// Functions:

// * ctrigger - cycle-by-cycle mode
// * jog - forward/backward via jogwheel

// restarts the clock
const resetClock = function () {
  // TODO is there a cleaner way?
  window.strudelMirror.stop();
  cyclestate.jog = 0;
  reset_timelines();
  window.strudelMirror.evaluate();
};

// resets the tap timestamps, ready for a fresh tap tempo
const resetTap = function () {
  window.ts = [];
};

const tap = function () {
  const maxsamples = 2;
  const ts = (window.ts ??= []);
  ts.push(Date.now());
  while (ts.length > maxsamples) {
    ts.shift();
  }
  console.log(ts.length);
  if (ts.length < 2) return;

  const intervals = [];
  let prev;
  for (let i = 1; i < ts.length; i++) {
    intervals.unshift(ts[i] - ts[i - 1]);
  }
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const newCps = 1000 / avg / tps;
  strudelMirror.repl.setCps(newCps);
  console.log(newCps);
};

window.onnote = function (n, v) {
  switch (n) {
  }
};

window.onserial = function (s) {
  tap();
};

export const yaxserial = async () => {
  try {
    if (!window.port) {
      window.port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      const reader = port.readable.getReader();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (window.onserial) {
          window.onserial(new TextDecoder().decode(value));
        }
      }
    }
  } catch (err) {
    console.log('Error: ' + err);
  }
};

export const yaxmidi = function () {
  if (!window.midi) {
    navigator.requestMIDIAccess().then(
      function (midiAccess) {
        for (let input of midiAccess.inputs.values()) {
          input.onmidimessage = window.onmidi;
        }
      },
      function () {
        console.error('could not access midi');
      },
    );
    window.midi = true;
  }

  const note = function (noteNumber, velocity, isNoteOn) {
    if (isNoteOn) {
      switch (noteNumber) {
        case 9:
        case 10:
        case 11:
        case 13:
          // jog wheel press - reset jog
          cyclestate.jog = 0;
          jogDisableUntil = Date.now() + 2000;
          break;
        case 29: // M
          cyclestate.active = 'm';
          reset_timelines();
          window.strudelMirror.evaluate();
          // resetClock();
          break;
        case 15: // N
          cyclestate.active = 'n';
          reset_timelines();
          window.strudelMirror.evaluate();
          // resetClock();
          break;
        case 17: // O
          cyclestate.active = 'o';
          reset_timelines();
          window.strudelMirror.evaluate();
          // resetClock();
          break;
        case 27: // P
          cyclestate.active = 'p';
          reset_timelines();
          window.strudelMirror.evaluate();
          // resetClock();
          break;
        case 36: // Q
          cyclestate.active = 'q';
          reset_timelines();
          window.strudelMirror.evaluate();
          break;
        case 21: // R
          cyclestate.active = 'r';
          reset_timelines();
          window.strudelMirror.evaluate();
          break;
        case 18: // S
          cyclestate.active = 's';
          reset_timelines();
          window.strudelMirror.evaluate();
          break;
        case 32: // T
          cyclestate.active = 't';
          reset_timelines();
          window.strudelMirror.evaluate();
          break;
        // case 36: // Q
        //   cyclestate.timeline = !cyclestate.timeline;
        //   cyclestate.i--;
        //   resetClock();
        //   tap();
        //   break;
        // case 21: // R
        //   cyclestate.timeline = !cyclestate.timeline;
        //   resetClock();
        //   tap();
        //   break;
        // case 18: // S
        //   cyclestate.timeline = !cyclestate.timeline;
        //   cyclestate.i++;
        //   resetClock();
        //   tap();
        //   break;
        // case 32: // T
        //   cyclestate.timeline++;
        //   cyclestate.i = 0;
        //   resetClock();
        //   tap();
        //   break;
        case 37: // U
          cyclestate.timeline = !cyclestate.timeline;
          cyclestate.i--;
          resetClock();
          break;
        case 22: // V
          cyclestate.timeline = !cyclestate.timeline;
          resetClock();
          break;
        case 19: // W
          cyclestate.timeline = !cyclestate.timeline;
          cyclestate.i++;
          resetClock();
          break;
        case 33: // X
          cyclestate.timeline++;
          cyclestate.i = 0;
          resetClock();
          break;
        case 34:
          tap();
          break;
        case 20:
          resetTap();
          break;
        case 38:
          window.strudelMirror.stop();
          break;
        case 23:
          window.strudelMirror.evaluate();
          break;
        default:
          console.log('unhandled note: ', noteNumber);
          if (window.onnote) {
            window.onnote(noteNumber, velocity);
          }
      }
      console.log('unhandled note: ', noteNumber);
    }
  };
  const cc = function (ccn, ccv) {
    if (ccn == 37) {
      // jog wheel
      if (Date.now() > jogDisableUntil) {
        if (ccv >= 64) {
          ccv = -128 + ccv;
        }
        cyclestate.jog += ccv / 1000;
      } else {
        console.log('jog disabled!');
      }
    }
    if (ccn == 36) {
      if (ccv >= 64) {
        ccv = -128 + ccv;
      }
      console.log(ccv);
      console.log(window.strudelMirror.repl.scheduler.cps + ccv / 1000);
      window.strudelMirror.repl.scheduler.setCps(window.strudelMirror.repl.scheduler.cps + ccv / 1000);
    }
  };

  window.onmidi = function (event) {
    const [status, data1, data2] = event.data;
    const command = status & 0xf0;
    if (command === 0x90 && data2 > 0) {
      // note number, velocity, note on
      note(data1, data2, true);
    } else if (command === 0xb0) {
      // cc number, cc value
      cc(data1, data2);
    }
  };
};

export const activate = register('activate', function (pat) {
  return new Pattern(function (state) {
    // console.log(cyclestate.active, state.controls['id']);
    return !cyclestate.active || state.controls['id'] === cyclestate.active ? pat.query(state) : [];
  });
});

// nudges in seconds
// Can't use state.controls._cps here because the queries in the draw for highlights etc doesn't have that metadata yet
export const nudge = register('nudge', function (secs, pat) {
  return new Pattern((state) => pat._early(secs / window.strudelMirror.repl.scheduler.cps).query(state));
});

export const jog = register('jog', function (pat) {
  return pat.nudge(signal(() => cyclestate.jog));
});

export const ctrigger = register(
  'ctrigger',
  function (pat) {
    return pat.early(signal((x) => window.cyclestate.i)).filterWhen((x) => x.lt(1));
  },
  false,
);

export const i = signal(() => cyclestate.i).segment(16);

export const settps = (_tps) => (tps = _tps);

export const open = signal((t) => t.min(1));
export const close = signal((t) => Fraction(1).sub(t).max(0));

export const shrinkRepeat = register(
  'shrinkRepeat',
  function (amount, times, pat) {
    if (!pat.hasSteps) {
      return nothing;
    }

    const list = pat.shrinklist(amount);
    list.push(nothing);
    const result = stepcat(...list.map((x) => stepcat(x, sound('cp -')).extend(times)));
    return result;
  },
  true,
  false,
  (x) => x.stepJoin(),
);

export const growRepeat = register(
  'growRepeat',
  function (amount, times, pat) {
    if (!pat.hasSteps) {
      return nothing;
    }

    const list = pat.shrinklist(amount);
    list.push(nothing);
    list.reverse();
    const result = stepcat(...list.map((x) => stepcat(x, sound('cp -')).extend(times)));
    return result;
  },
  true,
  false,
  (x) => x.stepJoin(),
);

const d = register('d', (pat) => pat.fshift(293.665));

export const morphs = register(
  'morphs',
  (from, to, pat) =>
    pat
      .color('white')
      .struct(morph(from, to, open.slow(8)))
      .withHap((hap) =>
        hap.whole.begin.cyclePos() == 0 ? hap.withValue((v) => ({ ...v, n: 1, color: 'yellow' })) : hap,
      ),
  false,
);

yaxmidi();
//yaxserial();
