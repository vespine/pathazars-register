import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import { ScreenHeading } from './ScreenHeading';
import { ROLL_HREF } from './useRoute';

/** Splits out the addresses, leaving any full stop or comma after them as text. */
const URL_PARTS = /(https:\/\/\S+?)(?=[.,]?(?:\s|$))/;

export function AboutScreen() {
  return (
    <section class="panel about" aria-labelledby="about-title">
      <ScreenHeading id="about-title">About this register</ScreenHeading>
      <p>
        {ATTRIBUTION.split(URL_PARTS).map((part, i) =>
          i % 2 ? (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer">
              {part}
            </a>
          ) : (
            part
          ),
        )}
      </p>
      <p>{DISCLAIMER}</p>
      <p>
        Your characters, homebrew and monsters, and the pictures you add, stay on this device. They are also in the copies you
        post (backup).
      </p>
      <p>
        <a class="button" href={ROLL_HREF}>
          Back to the roll
        </a>
      </p>
    </section>
  );
}
