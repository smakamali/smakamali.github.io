import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://aminkamali.com',
  trailingSlash: 'ignore',
  build: { assets: 'assets' },
  integrations: [sitemap({ filter: (page) => page === 'https://aminkamali.com/' })],
  // addresses of the old WordPress site
  redirects: {
    '/professional-experience': '/#experience',
    '/education': '/#education',
    '/publications': '/#publications',
    '/patents': '/#patents',
    '/blog-posts': '/#blog',
  },
  vite: { plugins: [tailwindcss()] },
});
