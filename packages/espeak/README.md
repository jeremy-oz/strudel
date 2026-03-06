# @strudel/espeak

This package contains a web/wasm implementation of espeak-NG that can be used to
synthesize words or sentences direclty inside strudel.

the module creates a worker that loads the wasm module (500Kb) & the language data for 104 languages (6MB)

## Install

```sh
npm i @strudel/espeak
```

## Implementation details

`espeak` is a GPL project has a long project history. It is a formant based synthesizer, which means that it internally has a database of phonemes and language rules that dictate what frequency formants can be used to build up words.

The nurturing of this database is a huge endeavour and espeak-NG currently supports 104 languages.

Support of espeak-NG on the web has been made possible by the work of many people. Among them, Eitan Isaacson of Mozilla wrote the initial port of eSpeak to JavaScript using emscripten in April 2015. Alberto Pettarin adapted that to work with eSpeak-NG in October 2016. The Chrome OS port is heavily based on the emscripten port, but targets WebAssembly instead of asm.js, and uses a completely rewritten JavaScript glue layer that implements Chrome's TTS Engine Extension API and outputs audio using an AudioWorklet from the Web Audio API.

According to the Chromium team, "Chrome OS comes with a port of the open-source eSpeak-NG speech synthesis engine. eSpeak-NG is lower quality than Google‘s “PATTS” speech engine, but it’s faster, uses less resouces, and supports more languages."

At the moment, this module uses the last working version of the wasm bundle inside chromeos that is available in the chromium repository : https://chromium.googlesource.com/chromiumos/third_party/espeak-ng/+/dccab67b84eb56553b447ba6022a37d8480cc215

After that commit, the wasm bundle moved elsewhere in the chromium galaxy. A newer version could be available from https://chromium.googlesource.com/chromiumos/third_party/espeak-ng/+log/refs/heads/chrome but it will need more work as the asset bundle is not commited anymore

Compilation instructions seem to have been removed by https://chromium.googlesource.com/chromiumos/third_party/espeak-ng/+/6694fbfb648bdf3b03e7b55d2b1abba7e1040fff but the previous instructions may still be working after https://chromium.googlesource.com/chromiumos/third_party/espeak-ng/+/38efdfd0590904a0368cb16799dcf129c9ac5e1d/README.chrome

In order to follow the upstream espeak-NG, it will be necessary to 
 - probably snapshot the `third_party/espeak-ng` of chromium os (GPL Licence)
 - understand what are the differences between espeak-NG HEAD and https://chromium.googlesource.com/chromiumos/third_party/espeak-ng/+/refs/heads/chrome
 - manage to compile the wasm & worker

