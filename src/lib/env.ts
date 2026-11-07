const env = import.meta.env;

const supabaseUrl = (env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

export const config = {
  supabaseUrl,
  supabaseKey: (env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '',
  demoMode: env.VITE_DEMO_MODE === 'true',
  /** Stays off until Google is set up in Supabase, because the button would lead to an error page. */
  googleSignIn: env.VITE_GOOGLE_SIGNIN === 'true',
  /** WhatsApp support number with country code, digits only (e.g. 9198XXXXXXXX). Empty hides the links. */
  supportWhatsApp: ((env.VITE_SUPPORT_WHATSAPP as string | undefined) ?? '').replace(/\D/g, ''),
  /** Support email address. Empty hides the links. */
  supportEmail: (env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() ?? '',
  /**
   * Where voice notes live. Default: the public "audio" bucket in Supabase
   * Storage. Set VITE_AUDIO_BASE_URL=/api/audio to serve them from Cloudflare
   * R2 through the Worker instead (see worker/index.ts).
   */
  audioBaseUrl:
    (env.VITE_AUDIO_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ||
    (supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/audio` : '/api/audio'),
};

export const isSupabaseConfigured =
  /^https:\/\/.+/.test(config.supabaseUrl) && config.supabaseKey.length > 20;
