import { Check, Copy, ExternalLink, Mail, MessageCircle, Send, Share2 } from 'lucide-react';
import { type ComponentType, useState } from 'react';
import { useFamily } from '../app/family';
import {
  SHARE_TEXT,
  SHARE_TITLE,
  type ShareChannel,
  shareChannels,
  shareWasCancelled,
  shouldUseSystemSheet,
} from '../domain/shareApp';
import { Button, cx, inputClass, Notice, Sheet } from './ui';

const ICONS: Record<ShareChannel['id'], ComponentType<{ className?: string }>> = {
  whatsapp: MessageCircle,
  facebook: ExternalLink,
  x: ExternalLink,
  telegram: Send,
  email: Mail,
};

/** The address of the home page, which explains PlayGrow to someone new. */
const appUrl = () => `${window.location.origin}/`;

function ShareSheet({ onClose }: { onClose: () => void }) {
  const url = appUrl();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Share PlayGrow">
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-2">
          Know a parent of a 2–5 year old who might enjoy this? Send them the link.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input
            aria-label="Link to PlayGrow"
            readOnly
            className={cx(inputClass, 'text-sm')}
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <Button onClick={copy} className="whitespace-nowrap">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
        {copyFailed ? (
          <Notice tone="warn">Couldn’t copy automatically. Please select the link above and copy it.</Notice>
        ) : null}
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {shareChannels(url).map(({ id, label, href }) => {
            const Icon = ICONS[id];
            return (
              <li key={id}>
                <a
                  href={href}
                  target={id === 'email' ? undefined : '_blank'}
                  rel="noreferrer"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-card px-3 text-sm font-semibold shadow-card transition hover:bg-paper-2"
                >
                  <Icon className="size-4" /> {label}
                </a>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-ink-3">
          For Instagram or anywhere else, copy the link and paste it in your story, bio or message.
        </p>
      </div>
    </Sheet>
  );
}

/** Opens the phone's own share sheet, or ours on a computer or if that one fails. */
export function useShareApp() {
  const { store } = useFamily();
  const [open, setOpen] = useState(false);

  async function share() {
    store.track('share_card_sent', { kind: 'app' });
    const touchFirst = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    if (shouldUseSystemSheet(Boolean(navigator.share), touchFirst)) {
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: appUrl() });
        return;
      } catch (err) {
        if (shareWasCancelled(err)) return;
      }
    }
    setOpen(true);
  }

  return { share, sheet: open ? <ShareSheet onClose={() => setOpen(false)} /> : null };
}

export function ShareAppButton({ className }: { className?: string }) {
  const { share, sheet } = useShareApp();
  return (
    <>
      <Button variant="secondary" onClick={share} className={className}>
        <Share2 className="size-4" /> Share with a friend
      </Button>
      {sheet}
    </>
  );
}
