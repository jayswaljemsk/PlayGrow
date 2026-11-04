const env = import.meta.env;

export const config = {
  supabaseUrl: (env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '',
  supabaseKey: (env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '',
  demoMode: env.VITE_DEMO_MODE === 'true',
};

export const isSupabaseConfigured =
  /^https:\/\/.+/.test(config.supabaseUrl) && config.supabaseKey.length > 20;
