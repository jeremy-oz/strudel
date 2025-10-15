/*
yaxu.mjs - <short description TODO>
Copyright (C) 2025 Alex McLean
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { signal } from './signal.mjs';
import { register } from './pattern.mjs';

export const playFor = (n) => signal((t) => t.gte(0) && t.lt(n));

export const first = playFor(1);

// **TODO**
// Buttons:

// * Jog wheel - skip forward/backward
// * encoder near jog - fine adjust tempo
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
  window.strudelMirror.evaluate();
};

// resets the tap timestamps, ready for a fresh tap tempo
const resetTap = function () {
  window.ts = [];
};

const tap = function () {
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
  const newCps = 1000 / avg;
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

  const bs = (window.bs ??= { i: 0, timeline: true });
  const note = function (noteNumber, velocity, isNoteOn) {
    if (isNoteOn) {
      switch (noteNumber) {
        case 37:
          bs.timeline = !bs.timeline;
          bs.i--;
          resetClock();
          break;
        case 22:
          bs.timeline = !bs.timeline;
          resetClock();
          break;
        case 19:
          bs.timeline = !bs.timeline;
          bs.i++;
          resetClock();
          break;
        case 33:
          bs.timeline++;
          bs.i = 0;
          resetClock();
          break;
        case 36:
          bs.timeline = !bs.timeline;
          bs.i--;
          resetClock();
          break;
        case 21:
          bs.timeline = !bs.timeline;
          resetClock();
          break;
        case 18:
          bs.timeline = !bs.timeline;
          bs.i++;
          resetClock();
          break;
        case 33:
          bs.timeline++;
          bs.i = 0;
          resetClock();
          break;
        case 34:
          tap();
          break;
        case 20:
          resetTap();
          break;
        default:
          console.log('unhandled note: ', noteNumber);
          if (window.onnote) {
            window.onnote(noteNumber, velocity);
          }
      }
    }
  };

  window.onmidi = function (event) {
    const [status, noteNumber, velocity] = event.data;
    const command = status & 0xf0;
    if (command === 0x90 && velocity > 0) {
      note(noteNumber, velocity, true);
    }
  };
};

// nudges in seconds
// Can't use state.controls._cps here because the queries in the draw for highlights etc doesn't have that metadata yet
export const nudge = register('nudge', function (secs, pat) {
  return new Pattern((state) => pat._early(secs / window.strudelMirror.repl.scheduler.cps).query(state));
});
