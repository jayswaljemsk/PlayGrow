import { describe, expect, it } from 'vitest';
import { formatEmail, formatName, looksLikeEmail } from './names';

describe('looksLikeEmail', () => {
  it.each(['priya@gmail.com', ' a.b+c@mail.example.in '])('accepts %s', (email) => {
    expect(looksLikeEmail(email)).toBe(true);
  });

  it.each(['not-an-email', 'priya@gmail', '@gmail.com', 'pri ya@gmail.com', 'a@b@c.com'])(
    'rejects %s',
    (email) => {
      expect(looksLikeEmail(email)).toBe(false);
    },
  );
});

describe('formatName', () => {
  it.each([
    ['priya', 'Priya'],
    ['PRIYA', 'Priya'],
    ['pRiYa', 'Priya'],
    ['PRiya', 'Priya'],
    ['priya sharma', 'Priya Sharma'],
    ['PRIYA SHARMA', 'Priya Sharma'],
    ['  pRiYa    sHaRmA  ', 'Priya Sharma'],
    ['chiku', 'Chiku'],
    ['ABHI', 'Abhi'],
  ])('tidies %s', (typed, saved) => {
    expect(formatName(typed)).toBe(saved);
  });

  it.each([
    ['mary-jane', 'Mary-Jane'],
    ["d'souza", "D'Souza"],
    ['O’BRIEN', 'O’Brien'],
    ["priya's", "Priya's"],
    ['a.k. sharma', 'A.K. Sharma'],
    ['élodie', 'Élodie'],
    ['chiku2', 'Chiku2'],
  ])('handles the punctuation and letters in %s', (typed, saved) => {
    expect(formatName(typed)).toBe(saved);
  });

  it.each(['JoJo', 'McDonald', 'DeSouza', 'PlayGrow'])('leaves deliberate capitals alone in %s', (name) => {
    expect(formatName(name)).toBe(name);
  });

  it.each([
    ['प्रिया', 'प्रिया'],
    ['प्रिया  शर्मा', 'प्रिया शर्मा'],
    ['राम kumar', 'राम Kumar'],
  ])('leaves scripts without capitals as typed in %s', (typed, saved) => {
    expect(formatName(typed)).toBe(saved);
  });

  it('leaves nothing as nothing, so a blank name is still caught as blank', () => {
    expect(formatName('')).toBe('');
    expect(formatName('   ')).toBe('');
  });

  it('gives the same answer when run twice', () => {
    for (const name of ['pRiYa sHARMA', "d'souza", 'mary-jane', 'JoJo', 'a.k. sharma', 'प्रिया']) {
      expect(formatName(formatName(name))).toBe(formatName(name));
    }
  });
});

describe('formatEmail', () => {
  it('saves every email in small letters with no stray spaces', () => {
    expect(formatEmail('  Parent@GMAIL.com ')).toBe('parent@gmail.com');
  });
});
