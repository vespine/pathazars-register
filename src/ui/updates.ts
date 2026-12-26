// Keeps the app available offline, and finds new versions of it. A new version is downloaded in the
// background and then waits: it takes over only from `applyUpdate`, or once every window is closed.

import { useEffect, useState } from 'preact/hooks';
import { saveEverything } from './unsaved';

let registration: ServiceWorkerRegistration | undefined;
/** The new version he has not put off. */
let offered: ServiceWorker | undefined;
const listeners = new Set<() => void>();

function offer(worker: ServiceWorker | undefined): void {
  offered = worker;
  listeners.forEach((listener) => listener());
}

/** Offers this version once it is downloaded, unless it is the very first, which replaces nothing. */
function follow(worker: ServiceWorker | null): void {
  if (!worker) return;
  const check = () => {
    if (worker.state === 'installed' && registration?.active) offer(worker);
  };
  check();
  worker.addEventListener('statechange', check);
}

/** Call once, when the app opens. */
export async function startUpdates(): Promise<void> {
  // Only the built app has a worker.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  try {
    registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  } catch {
    return; // The app still works, but only online.
  }
  const found = registration;
  follow(found.waiting);
  follow(found.installing);
  found.addEventListener('updatefound', () => follow(found.installing));

  // Offline, a check fails, and the next one will do.
  const look = () => void found.update().catch(() => {});
  look();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') look();
  });
}

/** Resolves once this version is in charge, or a still newer one has replaced it. */
function takeOver(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') resolve();
    };
    worker.addEventListener('statechange', check);
    worker.postMessage({ type: 'SKIP_WAITING' });
    check();
  });
}

/** Saves everything, then reloads into the new version. Rejects, staying put, if saving fails. */
export async function applyUpdate(): Promise<void> {
  await saveEverything();
  // None is waiting if another window has already switched to it.
  if (registration?.waiting) await takeOver(registration.waiting);
  // He may have typed something meanwhile.
  await saveEverything();
  location.reload();
}

/**
 * Hides the offer. The new version starts by itself once the app has been fully closed and opened
 * again. Until then, loading the page again or a still newer version brings the offer back.
 */
export const putOffUpdate = (): void => offer(undefined);

/** Whether to offer a new version, kept up to date. */
export function useUpdateReady(): boolean {
  const [ready, setReady] = useState(offered !== undefined);
  useEffect(() => {
    const listener = () => setReady(offered !== undefined);
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return ready;
}
