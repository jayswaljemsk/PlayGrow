import { describe, expect, it } from 'vitest';
import { neighbourTab, PULL_LIMIT, PULL_TRIGGER, resist, swipeStep, tabSlide, touchIntent } from './gestures';

describe('neighbourTab', () => {
  it('moves along the tab bar and stops at its ends', () => {
    expect(neighbourTab('/today', 1)).toBe('/journey');
    expect(neighbourTab('/journey', -1)).toBe('/today');
    expect(neighbourTab('/family', 1)).toBeNull();
    expect(neighbourTab('/today', -1)).toBeNull();
  });

  it('does nothing away from the tabs', () => {
    expect(neighbourTab('/play/c1/3', 1)).toBeNull();
  });
});

describe('tabSlide', () => {
  it('slides in from the side of the tab it came from', () => {
    expect(tabSlide('/today', '/moments')).toBe('left');
    expect(tabSlide('/family', '/journey')).toBe('right');
  });

  it('does not slide for other pages', () => {
    expect(tabSlide('/play/c1/3', '/today')).toBeNull();
    expect(tabSlide(null, '/today')).toBeNull();
    expect(tabSlide('/today', '/today')).toBeNull();
  });
});

describe('touchIntent', () => {
  it('waits until the finger has really moved', () => {
    expect(touchIntent(4, 5)).toBe('wait');
  });

  it('tells sideways from down and from scrolling', () => {
    expect(touchIntent(-40, 8)).toBe('sideways');
    expect(touchIntent(6, 40)).toBe('down');
    expect(touchIntent(6, -40)).toBe('other');
    expect(touchIntent(30, 30)).toBe('other');
  });
});

describe('swipeStep', () => {
  it('changes tab after a long enough swipe', () => {
    expect(swipeStep(-130, 390, 0.2)).toBe(1);
    expect(swipeStep(130, 390, 0.2)).toBe(-1);
  });

  it('changes tab after a quick flick', () => {
    expect(swipeStep(-60, 390, 0.8)).toBe(1);
  });

  it('stays put after a small, slow move', () => {
    expect(swipeStep(-60, 390, 0.1)).toBe(0);
    expect(swipeStep(-30, 390, 2)).toBe(0);
  });
});

describe('resist', () => {
  it('starts close to the finger, then never passes the limit', () => {
    expect(resist(20, PULL_LIMIT)).toBeGreaterThan(15);
    expect(resist(10_000, PULL_LIMIT)).toBeLessThan(PULL_LIMIT);
    expect(resist(-20, PULL_LIMIT)).toBe(0);
  });

  it('needs a deliberate pull, not a nudge, to refresh', () => {
    expect(resist(60, PULL_LIMIT)).toBeLessThan(PULL_TRIGGER);
    expect(resist(160, PULL_LIMIT)).toBeGreaterThan(PULL_TRIGGER);
  });
});
