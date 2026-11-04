import { config, isSupabaseConfigured } from '../lib/env';
import { createDemoStore } from './demoStore';
import { createSupabaseStore } from './supabaseStore';
import type { Store } from './types';

/**
 * Picks the backend. There is deliberately no fallback to a production
 * project: with no configuration and no demo flag, the app shows a setup error.
 */
export const store: Store | null = config.demoMode
  ? createDemoStore()
  : isSupabaseConfigured
    ? createSupabaseStore()
    : null;

export * from './types';
