import { describe, expect, it } from 'vitest';
import { parentOf } from './androidBack';

describe('where Back goes', () => {
  it.each([
    ['/today', null],
    ['/admin', null],
    ['/journey', '/today'],
    ['/moments', '/today'],
    ['/family', '/today'],
    ['/family/details', '/family'],
    ['/family/account', '/family'],
    ['/play/abc/3', '/today'],
    ['/survey/midpoint', '/today'],
    ['/admin/families', '/admin'],
    ['/admin/content', '/admin'],
  ])('from %s to %s', (from, to) => {
    expect(parentOf(from)).toBe(to);
  });

  it('leaves signed-out pages to the browser', () => {
    for (const path of ['/', '/auth', '/welcome', '/privacy', '/reset-password']) {
      expect(parentOf(path)).toBeUndefined();
    }
  });
});
