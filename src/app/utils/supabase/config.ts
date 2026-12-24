import { projectId as productionProject, publicAnonKey as productionKey } from './info';

// Preview builds require an isolated project and its public anon JWT.
export const projectId = import.meta.env.VITE_STAGING_SUPABASE_PROJECT_ID || productionProject;
export const publicAnonKey = import.meta.env.VITE_STAGING_SUPABASE_ANON_KEY || productionKey;
