export function NotSaved() {
  return (
    <p class="alert" role="alert">
      Not saved. Keep the app open and post a copy (backup) now.
    </p>
  );
}

export function LoadFailed(p: { onRetry(): void }) {
  return (
    <div class="load-failed">
      <p class="alert" role="alert">
        Your characters couldn't be opened. Nothing has been deleted.
      </p>
      <button type="button" class="primary" onClick={p.onRetry}>
        Try again
      </button>
    </div>
  );
}
