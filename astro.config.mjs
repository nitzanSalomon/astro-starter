// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // Change this to your real address once the site is deployed
  // (e.g. https://my-project.<account>.workers.dev or https://my-domain.com).
  // It's used for canonical URLs, sitemaps and social-sharing previews.
  site: 'https://example.com',

  // Static output: every page becomes a plain .html file at build time.
  // No server needed – which is why hosting can be free.
  output: 'static',

  // Pretty URLs: /chapters/first-light/ instead of /chapters/first-light.html
  trailingSlash: 'ignore',

  // Keep quotes as typed: automatic curly quotes don't suit Hebrew (רמב"ם).
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
});
