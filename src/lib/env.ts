const env = import.meta.env;

const supabaseUrl = (env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

export const config = {
  supabaseUrl,
  supabaseKey: (env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '',
  demoMode: env.VITE_DEMO_MODE === 'true',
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
