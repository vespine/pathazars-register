import { applyUpdate, putOffUpdate, useUpdateReady } from './updates';

/** Stands above the page's content, so it never covers a control. */
export function UpdatePrompt() {
  const ready = useUpdateReady();
  // If saving fails, the "Not saved" warning says so and this stays.
  const update = () => void applyUpdate().catch(() => {});
  return (
    // Kept in the page when empty, so that screen readers hear what arrives.
    <div class="update" aria-live="polite">
      {ready && (
        <>
          <p>A new version is ready. Your characters, homebrew and monsters are kept.</p>
          <div class="toolbar">
            <button type="button" class="primary" onClick={update}>
              Update
            </button>
            <button type="button" onClick={putOffUpdate}>
              Later
            </button>
          </div>
        </>
      )}
    </div>
  );
}
