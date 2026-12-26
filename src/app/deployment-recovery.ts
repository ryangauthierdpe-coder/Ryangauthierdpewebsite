export class ModuleLoadError extends Error {
  constructor(readonly cause: unknown) {
    super('A website module could not be loaded.');
  }
}

export async function importPage<T>(load: () => Promise<T>): Promise<T> {
  try { return await load(); }
  catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    if (/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|unable to preload css|chunkloaderror|loading (?:css )?chunk .* failed/i.test(message)) {
      throw new ModuleLoadError(error);
    }
    throw error;
  }
}

export const stalledNavigationEvent = 'dpe:stalled-navigation';
export type StalledNavigation = { signal: AbortSignal; url: string };

// A mounted shell can keep the current route (including its forms) alive while
// navigation is paused. A subsequent navigation aborts this loader normally.
// On initial startup there may be no shell; let the error boundary handle that.
export async function loadNavigationPage<T>(
  load: () => Promise<T>,
  request: Request,
  target: EventTarget | undefined = typeof window === 'undefined' ? undefined : window,
): Promise<T> {
  try { return await importPage(load); }
  catch (error) {
    if (!(error instanceof ModuleLoadError) || !target || request.signal.aborted) throw error;
    const detail: StalledNavigation = { signal: request.signal, url: request.url };
    if (target.dispatchEvent(new CustomEvent(stalledNavigationEvent, { cancelable: true, detail }))) throw error;
    return new Promise<T>((_resolve, reject) => {
      if (request.signal.aborted) reject(error);
      else request.signal.addEventListener('abort', () => reject(error), { once: true });
    });
  }
}

export async function newerDeployment(marker: Pick<HTMLMetaElement, 'content' | 'dataset'> | null, signal: AbortSignal): Promise<boolean> {
  if (!marker?.content || !marker.dataset.manifest) return false;
  try {
    const response = await fetch(marker.dataset.manifest, { cache: 'no-store', signal, redirect: 'error' });
    if (!response.ok) return false;
    const { version } = await response.json();
    return typeof version === 'string' && /^[a-f0-9-]{36}$/i.test(version) && version !== marker.content;
  } catch { return false; }
}
