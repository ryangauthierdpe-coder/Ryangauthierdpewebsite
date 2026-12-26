import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { build, type Plugin, type ResolvedConfig } from 'vite';
import { getPublicPage, privatePageTitles, publicPaths, publicStructuredData } from '../src/app/site-metadata';

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPaths.map(path => `  <url><loc>${escapeHtml(getPublicPage(path)!.url)}</loc></url>`).join('\n')}
</urlset>\n`;

async function prerender(config: ResolvedConfig): Promise<Record<string, string>> {
  // Keep server bundles out of dist and use the same Vite config so asset
  // URLs match the client build for both Make and Vercel.
  const temp = await mkdtemp(resolve(config.root, '.tmp-prerender-'));
  try {
    await build({
      configFile: config.configFile ?? false,
      mode: config.mode,
      publicDir: false,
      esbuild: { jsxDev: false },
      build: {
        ssr: 'scripts/render-public-pages.tsx',
        outDir: temp,
        target: 'node20',
        minify: false,
        rollupOptions: { output: { entryFileNames: 'render-public-pages.mjs' } },
      },
    });
    const result = resolve(temp, 'pages.json');
    await promisify(execFile)(process.execPath, [resolve(temp, 'render-public-pages.mjs'), result], {
      cwd: config.root, env: { ...process.env, NODE_ENV: 'production' },
    });
    return JSON.parse(await readFile(result, 'utf8'));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

function withPageMetadata(html: string, pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const privateTitle = privatePageTitles[path];
  if (privateTitle) {
    return html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(privateTitle)}</title>`)
      .replace(/<meta name="(?:robots|referrer)"[^>]*>/g, '')
      .replace(/<\/head>/, '<meta name="robots" content="noindex, nofollow" data-private-robots />\n<meta name="referrer" content="no-referrer" data-private-referrer />\n</head>')
      .replace(/<link rel="canonical"[^>]*>/, '')
      .replace(/<meta (?:property="og:[^"]*"|name="(?:description|twitter:[^"]*)")[^>]*>/g, '')
      .replace(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '');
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
  const schema = publicStructuredData(path);
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, (_match, start, end) => `${start}${escapeHtml(page.url)}${end}`)
    .replace(/<\/head>/, () => schema
      ? `<script type="application/ld+json" data-site-schema>${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>\n</head>`
      : '</head>');
}

export function publicPageHtml(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'dperyan-public-page-html',
    apply: (_config, env) => !env.isSsrBuild,
    configResolved(resolved) { config = resolved; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sitemap.xml') return next();
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(req.method === 'HEAD' ? undefined : sitemap);
      });
    },
    transformIndexHtml(html, context) {
      if (!context.server) return html;
      const path = (context.originalUrl ?? context.path).split('?')[0];
      return withPageMetadata(html, path === '/index.html' ? '/' : path);
    },
    writeBundle: {
      order: 'post',
      async handler(output) {
        if (!output.dir) return;
        const directory = resolve(output.dir);
        const version = randomUUID();
        const manifest = 'site-version.json';
        const html = (await readFile(resolve(directory, 'index.html'), 'utf8')).replace('</head>',
          `<meta name="dpe-build" content="${version}" data-manifest="${escapeHtml(config.base + manifest)}" />\n</head>`);
        const pages = await prerender(config);
        await Promise.all([...publicPaths, ...Object.keys(privatePageTitles)].map(async (path) => {
          const destination = resolve(directory, path === '/' ? 'index.html' : `${path.slice(1)}.html`);
          const metadata = withPageMetadata(html, path);
          if (getPublicPage(path) && (!pages[path] || !metadata.includes('<div id="root"></div>'))) {
            throw new Error(`Cannot insert prerendered HTML for ${path}`);
          }
          const page = pages[path] ? metadata.replace('<div id="root"></div>',
            () => `<div id="root" data-prerendered-path="${escapeHtml(path)}">${pages[path]}</div>`) : metadata;
          await mkdir(dirname(destination), { recursive: true });
          await writeFile(destination, page);
        }));
        await writeFile(resolve(directory, 'sitemap.xml'), sitemap);
        await writeFile(resolve(directory, manifest), JSON.stringify({ version }) + '\n');
      },
    },
  };
}
