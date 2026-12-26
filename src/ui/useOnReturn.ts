import { useLayoutEffect, useRef } from 'preact/hooks';

/** Calls `act` when he comes back to this window, because another one may have changed things. */
export function useOnReturn(act: () => void): void {
  const latest = useRef(act);
  latest.current = act;
  // A layout effect, so that there is no gap in which a return goes unnoticed.
  useLayoutEffect(() => {
    const onFocus = () => latest.current();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
