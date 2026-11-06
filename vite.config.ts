import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { swPrecache } from './scripts/sw-precache';

// No production keys live in this file. Every environment value comes from
// .env files (local) or the Cloudflare dashboard (deployed). If Supabase is not
// configured, the app shows a setup error unless VITE_DEMO_MODE=true is set.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare(), swPrecache()],
  build: { sourcemap: false },
  server: { port: 5173 },
});
