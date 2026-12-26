// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';

export default defineConfig({
  site: 'https://www.jasonvanmac.com',
  // React renders the homepage markup at build time; nothing ships to the browser without a client: directive.
  // Tailwind is only used by /classic, which loads its own base styles (src/styles/global.css).
  integrations: [react(), tailwind({ applyBaseStyles: false })],
});
