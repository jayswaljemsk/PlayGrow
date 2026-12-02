import { Eye, EyeOff, X } from 'lucide-react';
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Link, type LinkProps } from 'react-router';
import { AREA_INFO } from '../content/areas';
import type { AreaId } from '../content/types';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'haldi' | 'google';
const variants: Record<Variant, string> = {
  primary: 'bg-neel text-on-neel shadow-lift hover:brightness-110 active:brightness-95',
  haldi: 'bg-haldi text-[#2a1d02] shadow-card hover:brightness-105 active:brightness-95',
  secondary: 'bg-card text-ink border border-line shadow-card hover:bg-paper-2',
  ghost: 'text-ink-2 hover:bg-paper-2',
  danger: 'bg-terra text-on-terra hover:brightness-110',
  /** Google's own light sign-in button. It stays white in dark mode, as Google's guidelines allow. */
  google: 'bg-white text-[#1f1f1f] border border-[#747775] shadow-lift hover:bg-[#f2f2f2]',
};
const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none select-none';
const sizes = {
  md: 'h-12 px-5 text-[15px]',
  lg: 'h-14 px-6 text-base w-full',
  xl: 'h-16 px-6 text-lg w-full',
  sm: 'h-9 px-3.5 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  busy,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: keyof typeof sizes;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx(base, variants[variant], sizes[size], className)}
      disabled={busy || rest.disabled}
      {...rest}
    >
      {busy ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className,
  ...rest
}: LinkProps & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={cx(base, variants[variant], sizes[size], className)} {...rest} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
    />
  );
}

export function Card({
  className,
  children,
  as: As = 'div',
}: {
  className?: string;
  children: ReactNode;
  as?: 'div' | 'section' | 'article';
}) {
  return (
    <As className={cx('rounded-card bg-card shadow-card border border-line/60', className)}>{children}</As>
  );
}

export function AreaChip({ area, className }: { area: AreaId; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        className,
      )}
      style={{
        // Mixed with the text colour: readable (at least 4.5:1) for all areas in both themes.
        color: `color-mix(in srgb, var(--color-area-${area}) 60%, var(--pg-ink))`,
        background: `color-mix(in srgb, var(--color-area-${area}) 13%, transparent)`,
      }}
    >
      <span className="size-1.5 rounded-full" style={{ background: `var(--color-area-${area})` }} />
      {AREA_INFO[area].label}
    </span>
  );
}

const STAR_TEXT: Record<1 | 2 | 3, string> = {
  3: 'Strong evidence: tested in good studies with young children.',
  2: 'Good evidence: supported by research on this kind of play.',
  1: 'Early evidence: built on sound ideas, still being studied.',
};

export function EvidenceStars({ level, note }: { level: 1 | 2 | 3; note?: string | null }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-ink-3"
      title={`${STAR_TEXT[level]}${note ? ` (${note})` : ''}`}
    >
      <span aria-hidden className="tracking-tight text-haldi">
        {'★'.repeat(level)}
        <span className="text-line">{'★'.repeat(3 - level)}</span>
      </span>
      <span className="sr-only">{STAR_TEXT[level]}</span>
    </span>
  );
}
export const evidenceText = (level: 1 | 2 | 3) => STAR_TEXT[level];

/** Renders the tiny markdown used in scripts (**bold**, *italic*) as React nodes. No HTML is ever injected. */
export function Md({ text, className }: { text: string; className?: string }) {
  const nodes: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(
      m[1] !== undefined ? (
        <strong key={i++} className="font-semibold text-ink">
          {m[1]}
        </strong>
      ) : (
        <em key={i++}>{m[2]}</em>
      ),
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <span className={className}>{nodes}</span>;
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-ink-2">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-sm text-terra">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  'block h-12 w-full rounded-2xl border border-line bg-card px-4 text-[15px] text-ink placeholder:text-ink-3 focus:border-neel focus:outline-none focus:ring-4 focus:ring-neel/15';

/** A password box with a show/hide button. `what` names the box when a form has more than one. */
export function PasswordInput({
  what = 'password',
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & { what?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...rest} className={`${inputClass} pr-12`} type={show ? 'text' : 'password'} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-xl text-ink-3 hover:text-ink"
        aria-label={`${show ? 'Hide' : 'Show'} ${what}`}
        aria-pressed={show}
      >
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

/** Bottom sheet built on <dialog> for focus trapping and Escape handling. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click is a mouse shortcut; Escape closes natively
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-ink/40 backdrop:backdrop-blur-[2px] sm:m-auto sm:max-w-lg"
    >
      <div className="animate-rise max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[2rem] bg-paper px-5 pt-3 pb-8 sm:rounded-[2rem]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-ink-3 hover:bg-paper-2"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'ok'; children: ReactNode }) {
  const tones = {
    info: 'bg-neel-soft text-ink',
    warn: 'bg-terra-soft text-ink',
    ok: 'bg-leaf-soft text-ink',
  };
  return <div className={cx('rounded-2xl px-4 py-3 text-sm leading-relaxed', tones[tone])}>{children}</div>;
}

export function Logo({ className, withWord = true }: { className?: string; withWord?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="18" fill="var(--pg-neel)" />
        <path d="M32 50V31" stroke="var(--pg-haldi)" strokeWidth="5" strokeLinecap="round" />
        <path d="M32 33c0-9 6-15 15-15 0 9-6 15-15 15Z" fill="var(--pg-haldi)" />
        <path d="M32 37c0-7-5-12-12-12 0 7 5 12 12 12Z" fill="#fdf0d2" />
        <circle cx="32" cy="52" r="3" fill="var(--pg-haldi)" />
      </svg>
      {withWord ? (
        <span className="font-display text-[22px] font-semibold tracking-tight text-ink">PlayGrow</span>
      ) : null}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5 space-y-1">
      {eyebrow ? (
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">{eyebrow}</p>
      ) : null}
      <h1 className="text-[32px] leading-[1.1] font-semibold text-ink md:text-[40px]">{title}</h1>
      {children ? <div className="pt-1 text-[15px] text-ink-2">{children}</div> : null}
    </header>
  );
}
