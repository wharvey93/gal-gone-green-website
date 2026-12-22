// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import preact from '@astrojs/preact';

export default defineConfig({
  site: 'https://galgonegreen.com',
  // Each page is /path/index.html. Keep generated URLs (including the sitemap)
  // on the trailing-slash form the canonical tags and 301s use.
  trailingSlash: 'always',
  output: 'static',
  image: {
    service: { entrypoint: 'astro/assets/services/noop' },
  },
  integrations: [
    preact(),
    sitemap({
      // Keep noindex pages out of the sitemap (SEO D1, 13 Nov 2026).
      filter: (page) =>
        !page.includes('/quote-preview') &&
        !page.includes('/thank-you'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // PUBLIC_ is Astro's default. NEXT_PUBLIC_ is accepted so the Meta pixel id
    // can use the same name some hosts expect, without requiring a Next.js app.
    envPrefix: ['PUBLIC_', 'NEXT_PUBLIC_'],
  },
});
