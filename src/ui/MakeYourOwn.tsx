import { HOMEBREW_HREF } from './useRoute';

/** Goes beside a place to pick content. */
export const MakeYourOwn = ({ what }: { what: string }) => (
  <a class="make-own" href={HOMEBREW_HREF}>
    Make your own <span class="visually-hidden">{what}</span>
  </a>
);
