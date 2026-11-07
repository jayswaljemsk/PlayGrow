import { describe, expect, it } from 'vitest';
import { defaultCountry, normalizePhone, phoneToDraft } from './phone';

describe('normalizePhone', () => {
  it.each([
    ['98765 43210', '+919876543210'],
    ['098765-43210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['(987) 654 3210', '+919876543210'],
    ['6123456789', '+916123456789'],
  ])('reads the Indian number %s', (local, expected) => {
    expect(normalizePhone({ country: '+91', local })).toBe(expected);
  });

  it.each([
    ['9812345678', '+9779812345678'],
    ['977 9812345678', '+9779812345678'],
  ])('reads the Nepali number %s', (local, expected) => {
    expect(normalizePhone({ country: '+977', local })).toBe(expected);
  });

  it('never moves a number to another country', () => {
    expect(normalizePhone({ country: '+91', local: '9812345678' })).toBe('+919812345678');
    expect(normalizePhone({ country: '+977', local: '9812345678' })).toBe('+9779812345678');
  });

  it('accepts a full number from anywhere', () => {
    expect(normalizePhone({ country: '+91', local: '+44 7700 900123' })).toBe('+447700900123');
  });

  it('treats a blank box as no number', () => {
    expect(normalizePhone({ country: '+91', local: '' })).toBeNull();
    expect(normalizePhone({ country: '+91', local: '   ' })).toBeNull();
  });

  it.each([
    ['too short', '98765'],
    ['too long', '98765432101234'],
    ['letters', 'call me'],
    ['not a mobile', '1234567890'],
    ['a bad full number', '+12'],
  ])('rejects %s', (_name, local) => {
    expect(normalizePhone({ country: '+91', local })).toBeUndefined();
  });

  it('rejects an Indian-only mobile for Nepal', () => {
    expect(normalizePhone({ country: '+977', local: '7123456789' })).toBeUndefined();
  });
});

describe('phoneToDraft', () => {
  it('splits a stored number back into the form', () => {
    expect(phoneToDraft('+919876543210')).toEqual({ country: '+91', local: '9876543210' });
    expect(phoneToDraft('+9779812345678')).toEqual({ country: '+977', local: '9812345678' });
  });

  it('keeps a number from elsewhere whole', () => {
    expect(phoneToDraft('+447700900123').local).toBe('+447700900123');
  });

  it('survives a round trip', () => {
    for (const phone of ['+919876543210', '+9779812345678', '+447700900123']) {
      expect(normalizePhone(phoneToDraft(phone))).toBe(phone);
    }
  });

  it('starts empty when there is no number', () => {
    expect(phoneToDraft(null).local).toBe('');
  });
});

describe('defaultCountry', () => {
  it('starts on Nepal in Nepal and India everywhere else', () => {
    expect(defaultCountry('Asia/Kathmandu')).toBe('+977');
    expect(defaultCountry('Asia/Kolkata')).toBe('+91');
    expect(defaultCountry('Europe/London')).toBe('+91');
  });
});
