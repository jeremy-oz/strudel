/*
yaxu.mjs - <short description TODO>
Copyright (C) 2025 Alex McLean
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { signal } from './signal.mjs';

export const first = signal((t) => t.gte(0) && t.lt(1));

const reset = function () {
  window.strudelMirror.stop();
  window.strudelMirror.evaluate();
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
          reset();
          break;
        case 22:
          bs.timeline = !bs.timeline;
          reset();
          break;
        case 19:
          bs.timeline = !bs.timeline;
          bs.i++;
          reset();
          break;
        case 33:
          bs.timeline++;
          bs.i = 0;
          reset();
          break;
        case 36:
          bs.timeline = !bs.timeline;
          bs.i--;
          reset();
          break;
        case 21:
          bs.timeline = !bs.timeline;
          reset();
          break;
        case 18:
          bs.timeline = !bs.timeline;
          bs.i++;
          reset();
          break;
        case 33:
          bs.timeline++;
          bs.i = 0;
          reset();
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
