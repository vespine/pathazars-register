import { MONSTERS_HREF } from '../useRoute';

/** The way into the catalogue. It is all that the home page has of Phineas's. */
export function PhineasSign() {
  return (
    <a class="psst" href={MONSTERS_HREF}>
      {/* The nail, and the string from it. */}
      <svg viewBox="0 0 190 34" aria-hidden="true">
        <path d="M95 7L22 34M95 7L168 34" />
        <circle cx="95" cy="7" r="5" stroke="none" />
      </svg>
      <span class="psst-board">
        <em>Psst.</em> <strong>Phineas's Monster Catalogue.</strong> <span>Ask quietly.</span>
      </span>
    </a>
  );
}
