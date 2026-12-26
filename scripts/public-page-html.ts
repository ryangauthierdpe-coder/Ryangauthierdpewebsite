import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { getPublicPage, privatePageTitles, publicPaths } from '../src/app/site-metadata';

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function withPageMetadata(html: string, pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path !== '/') html = html.replace(/<link\b[^>]*\bdata-home-hero\b[^>]*>/g, '');
  const privateTitle = privatePageTitles[path];
  if (privateTitle) {
    return html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(privateTitle)}</title>`)
      .replace(/<meta name="(?:robots|referrer)"[^>]*>/g, '')
      .replace(/<\/head>/, '<meta name="robots" content="noindex, nofollow" data-private-robots />\n<meta name="referrer" content="no-referrer" data-private-referrer />\n</head>')
      .replace(/<link rel="canonical"[^>]*>/, '')
      .replace(/<meta (?:property="og:[^"]*"|name="(?:description|twitter:[^"]*)")[^>]*>/g, '')
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  }
  const page = getPublicPage(pathname);
  if (!page) return html;

  const values = {
    description: page.description,
    'og:description': page.description,
    'og:title': page.title,
    'og:url': page.url,
  };
  for (const [key, value] of Object.entries(values)) {
    html = html.replace(
      new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*(")`),
      (_match, start, end) => `${start}${escapeHtml(value)}${end}`,
    );
  }
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, (_match, start, end) => `${start}${escapeHtml(page.url)}${end}`);
}

export function publicPageHtml(): Plugin {
  return {
    name: 'dperyan-public-page-html',
    transformIndexHtml(html, context) {
      if (!context.server) return html;
      const path = (context.originalUrl ?? context.path).split('?')[0];
      return withPageMetadata(html, path === '/index.html' ? '/' : path);
    },
    async writeBundle(output) {
      if (!output.dir) return;
      const directory = resolve(output.dir);
      const html = await readFile(resolve(directory, 'index.html'), 'utf8');
      await Promise.all([...publicPaths, ...Object.keys(privatePageTitles)].map(async (path) => {
        const destination = resolve(directory, path === '/' ? 'index.html' : `${path.slice(1)}.html`);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, withPageMetadata(html, path));
      }));
    },
  };
}
