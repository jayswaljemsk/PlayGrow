import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(import.meta.dirname, '..', 'supabase', 'email-templates');
const templates = readdirSync(dir).filter((f) => f.endsWith('.html'));

describe('email templates', () => {
  it('cover sign-up, password reset and email change', () => {
    expect(templates.sort()).toEqual(['change-email.html', 'confirm-signup.html', 'reset-password.html']);
  });

  it.each(templates)('%s has a working link and is safe to send', (name) => {
    const html = readFileSync(join(dir, name), 'utf8');
    // The button and the copy-paste fallback both use Supabase's real link.
    expect(html.match(/href="\{\{ \.ConfirmationURL \}\}"/g)).toHaveLength(2);
    expect(html).toMatch(/ignore this email/);
    // Mail apps block these, and we don't track who opens an email.
    expect(html).not.toMatch(/<script|<img|<link|<style|https?:\/\//i);
    // Only variables Supabase provides, written the way it expects.
    for (const [, variable] of html.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)) {
      expect(['ConfirmationURL', 'Email', 'NewEmail']).toContain(variable);
    }
  });
});
