import { describe, it, expect } from 'vitest';
import { githubPath } from '../packages/superdough/sampler.mjs';

describe('githubPath', () => {
  it('returns base URL with trailing slash for minimal repo', () => {
    const url = githubPath('github:alice/myrepo');
    expect(url).toBe('https://raw.githubusercontent.com/alice/myrepo/main/');
  });

  it('returns directory URL with trailing slash when path component present', () => {
    const url = githubPath('github:tidal/dirt-samples/master/sounds');
    expect(url).toBe('https://raw.githubusercontent.com/tidal/dirt-samples/master/sounds/');
  });

  it('returns file URL when subpath is provided (no trailing slash)', () => {
    const url = githubPath('github:alice/myrepo', 'strudel.json');
    expect(url).toBe('https://raw.githubusercontent.com/alice/myrepo/main/strudel.json');
  });
});
