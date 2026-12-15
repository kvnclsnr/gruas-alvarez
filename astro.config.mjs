import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import sitemap from '@astrojs/sitemap';

// THE 404 PAGE IS SERVED AT EVERY ADDRESS THAT DOES NOT EXIST, AND ASKS SEARCH ENGINES NOT TO LIST IT: IT NEVER GOES IN THE SITEMAP
const isListedPage = (page) => !/\/404\/?$/.test(new URL(page).pathname);

export default defineConfig({
  /*
    FINAL ADDRESS OF THE SITE, WITHOUT www (THE www ADDRESS REDIRECTS HERE, SET UP IN CLOUDFLARE): THE CANONICAL URL, THE SITEMAP,
    `robots.txt`, THE SHARE IMAGES AND THE SEARCH ENGINE DATA ALL READ IT
  */
  site: 'https://gruasalvarezsm.com',
  
  output: 'static',
  devToolbar: { enabled: false },
  
  // THE `.md` FILES OF `src/data/` HOLD ONLY FIELDS, NEVER CODE BLOCKS, SO MARKDOWN NEEDS NO SYNTAX HIGHLIGHTER
  markdown: { syntaxHighlight: false },
  
  integrations: [icon(), sitemap({ filter(page) { return isListedPage(page); } })],
  vite: { plugins: [tailwindcss()] },
});
