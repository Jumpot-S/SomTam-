import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = (env.BASE_PATH || '/').replace(/\/?$/, '/');
  const shop = env.VITE_SHOP_NAME || 'ร้านส้มตำ';
  return {
    base,
    plugins: [
      react(),
      tailwind(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: `${shop} POS`,
          short_name: 'ส้มตำ POS',
          lang: 'th',
          display: 'standalone',
          id: base,
          start_url: `${base}#/login`,
          scope: base,
          theme_color: '#c2410c',
          background_color: '#fff7ed',
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        // precache เฉพาะไฟล์ static — ไม่ cache การเรียก API ของ Supabase
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      }),
    ],
  };
});
