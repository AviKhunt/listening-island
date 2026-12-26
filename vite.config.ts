import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
import { offline } from './build/offline.ts';
import hosting from './vercel.json' with { type: 'json' };

/** The same headers as the real site, so that nothing works here that would not work there. */
const online = Object.fromEntries(hosting.headers[0].headers.map(({ key, value }) => [key, value]));
/** Lets the speech models use several processor threads. The full policy would get in the way of live reloading. */
const isolation = Object.fromEntries(Object.entries(online).filter(([key]) => key.startsWith('Cross-Origin')));
/** These servers leave the headers out when they answer that a file has not changed, and Safari then refuses to start a worker from it. */
const nothingKept = { 'Cache-Control': 'no-store' };

/** The picture a shared link shows. Other sites want its whole address, and only the host knows how this one is called. */
export function linkPreview(site: string | undefined, page: string): HtmlTagDescriptor[] {
  if (!site) return [];
  const about = {
    'og:url': `https://${site}${page}`,
    'og:image': `https://${site}/cover.jpg`,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': 'A turtle the size of an island swims over a sea of clouds with a forest on its back, and smiles at you',
  };
  return Object.entries(about).map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' }));
}

/** Pages find their files next to themselves, but the page for lost visitors is shown at any address. */
export const fromTheTop = (html: string): string => html.replaceAll('"./', '"/');

const NOT_FOUND = '/404.html';
const pages: Plugin = {
  name: 'pages',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { path }) => (path === NOT_FOUND ? fromTheTop(html) : { html, tags: linkPreview(process.env.VERCEL_PROJECT_PRODUCTION_URL, path.replace(/index\.html$/, '')) }),
  },
};

export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [pages, offline()],
  server: { port: 5173, strictPort: true, headers: { ...isolation, ...nothingKept } },
  preview: { port: 4173, strictPort: true, headers: { ...online, ...nothingKept } },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200, rolldownOptions: { input: { site: 'index.html', play: 'play/index.html', privacy: 'privacy/index.html', missing: '404.html' } } },
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
});
