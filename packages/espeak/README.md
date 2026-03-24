# @strudel/espeak

This package contains a web/wasm implementation of espeak-NG that can be used to
synthesize words or sentences direclty inside strudel.

The module creates a worker that loads the main wasm module with phoneme data (1.4MB / 600KB gzipped).
The language/dictionary data is then lazily loaded depending on requested languages (around 50KB per language)

## Install

```sh
npm i @strudel/espeak
```

## Usage

```
setCpm(50)
$: s("bd bd [hh hh]")
$: s("talking <music panic>").bank("espeak").wpm(150).voice("announcer").gain(4).someCyclesBy(.6, x=>x.speed(0))
$: note("a2 b2 <a2 b2>").s("`[[au:]]` `[[ai:]]`").bank('espeak.f0').voice("<Andrea Gene [f2 m4]>").gain(.5)
```

The module creates 2 virtual sound banks : 
 - 'espeak' for classic espeak
 - 'espeak.f0' for espeak with a forced fundamental frequency. Voices are more metallic but follow the `note` frequencies

`wpm` can be used to vary the word-per-minute reading rate (between 50 & 450)

`voice` can be used to select a specific voice timbre. The list of available voices can be found on https://github.com/espeak-ng/espeak-ng/tree/master/espeak-ng-data/voices/!v

`i18n` can be used to select the language that can have an impact on the words => phonemes translation

mini-notation can be used for 
 - word by word utterances like in `"hello world"`
 - phonemes utterances like in ```"`[[ai:]]`"```
 - sentence utterance like in ```"`hello world`"```



## Implementation details

`espeak` is a GPL project with a long project history. It is a formant based synthesizer, which means that it internally has a database of phonemes and language rules that dictate what frequency formants can be used to build up words.

The nurturing of this database is a huge endeavour and espeak-NG currently supports 100+ languages.

Support of espeak-NG on the web has been made possible by the work of many people. Among them, Eitan Isaacson of Mozilla wrote the initial port of eSpeak to JavaScript using emscripten in April 2015. Alberto Pettarin adapted that to work with eSpeak-NG in October 2016. The Chrome OS port is heavily based on the emscripten port, but targets WebAssembly instead of asm.js.

This package is a standalone package that holds all the necessary assets to make espeak-ng work inside strudel.

These assets are coming from a modified version of espeak-ng available on https://codeberg.org/jeromew/espeak-ng

