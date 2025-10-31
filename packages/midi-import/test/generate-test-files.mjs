#!/usr/bin/env node
/**
 * Script to generate test MIDI files
 * Run with: node test/generate-test-files.mjs
 */

import { generateAllTestFiles } from './midi-generator.mjs';

generateAllTestFiles().catch(console.error);
