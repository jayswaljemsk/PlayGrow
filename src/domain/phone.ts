// A parent's WhatsApp number, stored in the international form: +919876543210.
// India and Nepal both use 10-digit mobiles that can start with 9, so the
// country must be chosen rather than guessed from the number.
export const COUNTRIES = [
  { code: '+91', label: 'India +91', mobile: /^[6-9]\d{9}$/ },
  { code: '+977', label: 'Nepal +977', mobile: /^9\d{9}$/ },
] as const;
export type CountryCode = (typeof COUNTRIES)[number]['code'];

export interface PhoneDraft {
  country: CountryCode;
  /** What the parent typed. Starting with + means a full number from any country. */
  local: string;
}

export const emptyPhone = (country: CountryCode = defaultCountry()): PhoneDraft => ({ country, local: '' });

export function defaultCountry(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone): CountryCode {
  return timeZone === 'Asia/Kathmandu' ? '+977' : '+91';
}

/** The stored number, or null if left blank. Undefined means it isn't a valid number. */
export function normalizePhone({ country, local }: PhoneDraft): string | null | undefined {
  const typed = local.replace(/[\s().-]/g, '');
  if (!typed) return null;
  if (typed.startsWith('+')) return /^\+[1-9]\d{7,14}$/.test(typed) ? typed : undefined;

  const { mobile } = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  // Parents often add a leading 0 or their country code out of habit.
  const digits = [typed, typed.replace(/^0/, ''), typed.replace(new RegExp(`^${country.slice(1)}`), '')];
  const match = digits.find((d) => mobile.test(d));
  return match ? `${country}${match}` : undefined;
}

/** Turns a stored number back into what the form shows. */
export function phoneToDraft(phone: string | null | undefined): PhoneDraft {
  if (!phone) return emptyPhone();
  const country = COUNTRIES.find((c) => phone.startsWith(c.code));
  return country
    ? { country: country.code, local: phone.slice(country.code.length) }
    : { country: defaultCountry(), local: phone };
}
