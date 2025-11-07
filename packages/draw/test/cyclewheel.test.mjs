import { describe, it, expect } from 'vitest';
import { Pattern } from '@strudel/core';
import { getCycleWheelPainter } from '../cyclewheel.mjs';
import '../cyclewheel.mjs'; // Import to add prototype methods

describe('cyclewheel', () => {
  it('Pattern.prototype.cyclewheel should be a function', () => {
    expect(typeof Pattern.prototype.cyclewheel).toBe('function');
  });

  it('Pattern.prototype.circleview should be an alias', () => {
    expect(Pattern.prototype.circleview).toBe(Pattern.prototype.cyclewheel);
  });

  it('getCycleWheelPainter should return a function', () => {
    const painter = getCycleWheelPainter();
    expect(typeof painter).toBe('function');
  });

  it('getCycleWheelPainter should accept options', () => {
    const painter = getCycleWheelPainter({
      radiusRatio: 0.5,
      showLabels: false,
    });
    expect(typeof painter).toBe('function');
  });

  it('cyclewheel should return a pattern with painters', () => {
    const pattern = new Pattern(() => []).cyclewheel();
    expect(pattern).toBeInstanceOf(Pattern);
    const painters = pattern.getPainters();
    expect(painters.length).toBeGreaterThan(0);
  });

  it('cyclewheel should accept options', () => {
    const pattern = new Pattern(() => []).cyclewheel({
      showLabels: false,
      radiusRatio: 0.6,
    });
    expect(pattern).toBeInstanceOf(Pattern);
  });
});
