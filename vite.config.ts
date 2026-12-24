import { defineConfig, type Plugin } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { publicPageHtml } from './scripts/public-page-html'
import { projectId as productionProject } from './src/app/utils/supabase/info'

function guardPreviewBackend(): Plugin {
  return {
    name: 'dperyan-preview-backend',
    configResolved({ env }) {
      const project = env.VITE_STAGING_SUPABASE_PROJECT_ID;
      const key = env.VITE_STAGING_SUPABASE_ANON_KEY;
      const target = process.env.VERCEL_ENV;
      if (target === 'production' && (project || key)) {
        throw new Error('Remove staging Supabase variables from the Production environment.');
      }
      if (!project && !key && target !== 'preview') return;
      let claims: { role?: string; ref?: string } = {};
      try {
        claims = JSON.parse(Buffer.from(key?.split('.')[1] ?? '', 'base64url').toString());
      } catch {
        // Configuration sanity check only. Supabase performs real token verification.
      }
      if (!project || project === productionProject || !/^[a-z0-9]{20}$/.test(project) || claims.role !== 'anon' || claims.ref !== project) {
        throw new Error('Set Preview-only VITE_STAGING_SUPABASE_PROJECT_ID and its matching public legacy anon key (VITE_STAGING_SUPABASE_ANON_KEY). Never use the production project or a service-role key.');
      }
    },
  };
}

// Replaces any noindex/nofollow robots meta tag injected by the build pipeline
function enforceIndexable(): Plugin {
  return {
    name: 'enforce-indexable',
    transformIndexHtml(html: string) {
      // Replace any noindex or nofollow robots meta with index, follow
      return html.replace(
        /<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/gi,
        '<meta name="robots" content="index, follow" />'
      );
    },
  };
}

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
    enforceIndexable(),
    publicPageHtml(),
    guardPreviewBackend(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
