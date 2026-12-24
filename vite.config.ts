/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative paths, so the build works under any host path.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Blackjack Count Trainer',
        short_name: 'Count Trainer',
        description: 'Practise keeping a Hi-Lo count while playing blackjack hands.',
        display: 'standalone',
        start_url: '.',
        theme_color: '#0d3b20',
        background_color: '#0d3b20',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { environment: 'node', globals: true },
});
