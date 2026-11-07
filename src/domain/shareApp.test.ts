import { describe, expect, it } from 'vitest';
import { SHARE_TEXT, shareChannels, shareWasCancelled, shouldUseSystemSheet } from './shareApp';

const URL_ = 'https://app.example.test/';
const link = (id: string) => shareChannels(URL_).find((c) => c.id === id)?.href ?? '';

describe('shareChannels', () => {
  it('puts the words and the address into a WhatsApp message', () => {
    const text = new URL(link('whatsapp')).searchParams.get('text');
    expect(text).toBe(`${SHARE_TEXT} ${URL_}`);
  });

  it('gives Facebook only the address, because it builds the card from the preview tags', () => {
    expect(new URL(link('facebook')).searchParams.get('u')).toBe(URL_);
  });

  it('passes the address and words to X and Telegram', () => {
    for (const id of ['x', 'telegram']) {
      const params = new URL(link(id)).searchParams;
      expect(params.get('url')).toBe(URL_);
      expect(params.get('text')).toBe(SHARE_TEXT);
    }
  });

  it('fills in an email without choosing who it goes to', () => {
    expect(link('email')).toMatch(/^mailto:\?subject=/);
    expect(decodeURIComponent(link('email'))).toContain(URL_);
  });
});

describe('the words people share', () => {
  it('make no claims the research policy forbids', () => {
    expect(SHARE_TEXT).not.toMatch(/IQ|smart|brain|guarantee|best|proven/i);
    expect(SHARE_TEXT).toContain('free');
  });
});

describe('shouldUseSystemSheet', () => {
  it('uses the phone’s sheet only on a touch-first device that has one', () => {
    expect(shouldUseSystemSheet(true, true)).toBe(true);
    expect(shouldUseSystemSheet(true, false)).toBe(false);
    expect(shouldUseSystemSheet(false, true)).toBe(false);
  });
});

describe('shareWasCancelled', () => {
  it('tells backing out from a real failure', () => {
    expect(shareWasCancelled(new DOMException('Share canceled', 'AbortError'))).toBe(true);
    expect(shareWasCancelled(new DOMException('Not allowed', 'NotAllowedError'))).toBe(false);
    expect(shareWasCancelled('anything else')).toBe(false);
  });
});
