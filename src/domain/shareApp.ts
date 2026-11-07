// Sharing the app itself, as opposed to one day's game (see domain/messages.ts).
// The words stay within the research claims policy: no promises about results.

export const SHARE_TITLE = 'PlayGrow · One small game a day';
export const SHARE_TEXT =
  'I found PlayGrow: one small, screen-free game a day for children aged 2–5, using things already at home. It’s a free 20-day pilot.';

export interface ShareChannel {
  id: 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'email';
  label: string;
  href: string;
}

/** Instagram has no share link for the web, so its route is the copied link. */
export function shareChannels(url: string): ShareChannel[] {
  const u = encodeURIComponent(url);
  const text = encodeURIComponent(SHARE_TEXT);
  return [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${text}%20${u}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${text}&url=${u}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${text}` },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(SHARE_TITLE)}&body=${text}%0A%0A${u}`,
    },
  ];
}

/**
 * Phones get their own share sheet, which lists every app they have. Computers
 * get ours: browsers there may offer a sparse sheet, or none at all.
 */
export const shouldUseSystemSheet = (canShare: boolean, touchFirst: boolean) => canShare && touchFirst;

/** Backing out of the phone's sheet is a choice, not a failure. */
export const shareWasCancelled = (err: unknown) => err instanceof Error && err.name === 'AbortError';
