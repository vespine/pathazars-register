import type { Unreadable } from '../storage/db';

export function NotSaved() {
  return (
    <p class="alert" role="alert">
      Not saved. Keep the app open and post a copy (backup) now.
    </p>
  );
}

export function LoadFailed(p: { what?: string; onRetry(): void }) {
  return (
    <div class="load-failed">
      <p class="alert" role="alert">
        Your {p.what ?? 'characters'} couldn't be opened. Nothing has been deleted.
      </p>
      <button type="button" class="primary" onClick={p.onRetry}>
        Try again
      </button>
    </div>
  );
}

export function CouldNotOpen({ records, one, many }: { records: Unreadable[]; one: string; many: string }) {
  const n = records.length;
  return (
    <p class="notice">
      {n === 1
        ? `1 ${one} couldn't be opened. It has not been deleted.`
        : `${n} ${many} couldn't be opened. They have not been deleted.`}
      {records.some((r) => r.reason === 'newer') && ' Updating the app may help.'}
      {` Copies you post won't include ${n === 1 ? 'it' : 'them'}.`}
    </p>
  );
}
