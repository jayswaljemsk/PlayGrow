import { describe, expect, it } from 'vitest';
import { isInAppBrowser } from './inAppBrowser';

const WEBKIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A155F)';
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

describe('isInAppBrowser', () => {
  it.each([
    ['Instagram on Android', `${ANDROID.replace(')', '; wv)')} ${CHROME} Instagram 300.0`],
    ['Facebook on Android', `${ANDROID.replace(')', '; wv)')} ${CHROME} [FB_IAB/FB4A;FBAV/450.0]`],
    ['Instagram on iPhone', `${IPHONE} ${WEBKIT} Mobile/15E148 Instagram 300.0`],
    ['any Android app’s web view', `${ANDROID.replace(')', '; wv)')} ${CHROME}`],
    ['an unnamed iPhone app’s web view', `${IPHONE} ${WEBKIT} Mobile/15E148`],
  ])('spots %s', (_name, agent) => {
    expect(isInAppBrowser(agent, false)).toBe(true);
  });

  it.each([
    ['Chrome on Android', `${ANDROID} ${CHROME}`],
    ['Safari on iPhone', `${IPHONE} ${WEBKIT} Version/18.0 Mobile/15E148 Safari/604.1`],
    ['Chrome on iPhone', `${IPHONE} ${WEBKIT} CriOS/130.0 Mobile/15E148 Safari/604.1`],
    [
      'Chrome on a laptop',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36',
    ],
  ])('leaves %s alone', (_name, agent) => {
    expect(isInAppBrowser(agent, false)).toBe(false);
  });

  it('leaves an iPhone home-screen app alone', () => {
    expect(isInAppBrowser(`${IPHONE} ${WEBKIT} Mobile/15E148`, true)).toBe(false);
  });
});
