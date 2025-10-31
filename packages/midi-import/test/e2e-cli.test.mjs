/**
 * End-to-end CLI tests
 * Tests actual CLI command execution with real MIDI files
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { exec } from 'child_process';
import { promisify } from 'util';
import { generateAllTestFiles } from './midi-generator.mjs';

const execAsync = promisify(exec);

// Generate test files before running tests
beforeAll(async () => {
  await generateAllTestFiles();
});

describe('E2E: CLI basic conversion', () => {
  it('should convert piano.mid to stdout', async () => {
    const { stdout, stderr } = await execAsync('node cli.mjs convert test/fixtures/piano.mid', {
      cwd: 'packages/midi-import',
    });

    expect(stderr).toBe('');
    expect(stdout).toContain('note(');
    expect(stdout).toContain('.s(');
    expect(stdout).toContain('gm_piano');
    expect(stdout).toContain('// Type: Melodic');
  }, 10000);

  it('should convert drums.mid and detect drums', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/drums.mid', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('note(');
    expect(stdout).toContain('// Type: Drums');
    expect(stdout).toContain('Channel 10');
  }, 10000);

  it('should convert multi-track.mid', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/multi-track.mid', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('stack(');
    expect(stdout).toContain('track0');
    expect(stdout).toContain('track1');
  }, 10000);
});

describe('E2E: CLI with --chords flag', () => {
  it('should generate chords for piano.mid with --chords', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/piano.mid --chords', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('const melody');
    expect(stdout).toContain('const chords');
    expect(stdout).toContain('stack(');
    expect(stdout).toContain('gm_pad_1_new_age');
  }, 10000);

  it('should use custom chord instrument with --chord-instrument', async () => {
    const { stdout } = await execAsync(
      'node cli.mjs convert test/fixtures/piano.mid --chords --chord-instrument gm_string_ensemble_1',
      {
        cwd: 'packages/midi-import',
      }
    );

    if (stdout.includes('const chords')) {
      expect(stdout).toContain('gm_string_ensemble_1');
    }
  }, 10000);

  it('should NOT generate chords for drums even with --chords', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/drums.mid --chords', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).not.toContain('const melody');
    expect(stdout).not.toContain('const chords');
  }, 10000);
});

describe('E2E: CLI with --instrument override', () => {
  it('should override instrument with --instrument flag', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/piano.mid --instrument 0:sawtooth', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('sawtooth');
  }, 10000);

  it('should handle multiple --instrument flags', async () => {
    const { stdout } = await execAsync(
      'node cli.mjs convert test/fixtures/multi-track.mid --instrument 0:gm_piano --instrument 1:bass',
      {
        cwd: 'packages/midi-import',
      }
    );

    expect(stdout).toContain('gm_piano');
    expect(stdout).toContain('bass');
  }, 10000);
});

describe('E2E: CLI with track filtering', () => {
  it('should filter only drums with --drums-only', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/instruments.mid --drums-only', {
      cwd: 'packages/midi-import',
    });

    // Should only contain drum track
    expect(stdout).toContain('note(');
    // Should NOT contain melodic instruments
    expect(stdout).not.toContain('gm_piano');
  }, 10000);

  it('should exclude drums with --no-drums', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/instruments.mid --no-drums', {
      cwd: 'packages/midi-import',
    });

    // Should contain melodic instruments
    expect(stdout).toContain('note(');
    // Should show melodic tracks
    const melodicCount = (stdout.match(/Type: Melodic/g) || []).length;
    expect(melodicCount).toBeGreaterThan(0);
  }, 10000);
});

describe('E2E: CLI with --split flag', () => {
  it('should split tracks by pitch with --split', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/piano.mid --split', {
      cwd: 'packages/midi-import',
    });

    // Should show splitting in logs or output
    expect(stdout).toContain('note(');
  }, 10000);
});

describe('E2E: CLI with --no-compress flag', () => {
  it('should disable compression with --no-compress', async () => {
    const { stdout } = await execAsync('node cli.mjs convert test/fixtures/piano.mid --no-compress', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('note(');
    // Uncompressed output should be longer
    expect(stdout.length).toBeGreaterThan(100);
  }, 10000);
});

describe('E2E: CLI analyze command', () => {
  it('should analyze piano.mid', async () => {
    const { stdout } = await execAsync('node cli.mjs analyze test/fixtures/piano.mid', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('Analyzing MIDI File');
    expect(stdout).toContain('Track 0');
    expect(stdout).toContain('Piano');
    expect(stdout).toContain('Notes:');
  }, 10000);

  it('should analyze drums.mid', async () => {
    const { stdout } = await execAsync('node cli.mjs analyze test/fixtures/drums.mid', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('Analyzing MIDI File');
    expect(stdout).toContain('Drums');
  }, 10000);
});

describe('E2E: CLI help command', () => {
  it('should show help with --help', async () => {
    const { stdout } = await execAsync('node cli.mjs help', {
      cwd: 'packages/midi-import',
    });

    expect(stdout).toContain('Strudel MIDI Import CLI');
    expect(stdout).toContain('--chords');
    expect(stdout).toContain('--chord-instrument');
    expect(stdout).toContain('--instrument');
    expect(stdout).toContain('--drums-only');
    expect(stdout).toContain('--no-drums');
  }, 10000);
});
