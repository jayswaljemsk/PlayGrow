import { COUNTRIES, type CountryCode, type PhoneDraft } from '../domain/phone';
import { cx, Field, inputClass } from './ui';

export const BAD_PHONE = 'Please check this number. For another country, start with + and the country code.';

export function PhoneField({
  value,
  onChange,
  error,
}: {
  value: PhoneDraft;
  onChange: (next: PhoneDraft) => void;
  error?: string | null;
}) {
  return (
    <Field
      label="WhatsApp number (optional)"
      hint="Only for your reminder, today’s game or help on WhatsApp. We never share it."
      error={error}
    >
      {(id) => (
        <div className="grid grid-cols-[7.75rem_minmax(0,1fr)] gap-2">
          <select
            aria-label="Country"
            className={cx(inputClass, 'px-3')}
            value={value.country}
            onChange={(e) => onChange({ ...value, country: e.target.value as CountryCode })}
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className={inputClass}
            maxLength={24}
            placeholder="98765 43210"
            value={value.local}
            onChange={(e) => onChange({ ...value, local: e.target.value })}
          />
        </div>
      )}
    </Field>
  );
}
