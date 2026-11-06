import { Check } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { cx, Md } from './ui';

function load(key: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`playgrow-${key}`) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/** Tap-to-tick list. Ticks are remembered on this device only (never sent anywhere). */
export function Checklist({
  items,
  storageKey,
  hint = 'tap to tick',
  footer,
}: {
  items: string[];
  storageKey: string;
  hint?: string;
  footer?: ReactNode;
}) {
  const [ticked, setTicked] = useState<string[]>(() => load(storageKey));
  const toggle = (item: string) => {
    const next = ticked.includes(item) ? ticked.filter((x) => x !== item) : [...ticked, item];
    setTicked(next);
    try {
      localStorage.setItem(`playgrow-${storageKey}`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const count = items.filter((i) => ticked.includes(i)).length;
  const all = count === items.length && items.length > 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className={cx('text-xs font-semibold', all ? 'text-leaf' : 'text-ink-3')}>
          {all ? 'All ready ✓' : `${count} of ${items.length} ready · ${hint}`}
        </p>
        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line" aria-hidden>
          <span
            className="block h-full rounded-full bg-leaf transition-[width] duration-500"
            style={{ width: `${items.length ? (count / items.length) * 100 : 0}%` }}
          />
        </span>
      </div>
      <ul className="mt-2 space-y-1">
        {items.map((item) => {
          const on = ticked.includes(item);
          return (
            <li key={item}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(item)}
                className={cx(
                  'flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left text-[15px] leading-snug transition hover:bg-paper-2 active:scale-[0.99]',
                  on ? 'text-ink-3 line-through' : 'text-ink-2',
                )}
              >
                <span
                  className={cx(
                    'mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition',
                    on ? 'border-leaf bg-leaf text-on-leaf' : 'border-ink-3',
                  )}
                >
                  {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
                </span>
                <Md text={item} />
              </button>
            </li>
          );
        })}
      </ul>
      {footer}
    </div>
  );
}

/** Split a materials line ("3 katoris; 1 toy.") into tickable items. */
export function splitItems(text: string, separator: RegExp = /;\s*|\s·\s/): string[] {
  return text
    .split(separator)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}
