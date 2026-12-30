import { useId } from 'preact/hooks';
import { NUDGES, nudgeSays, withNudge, type NudgeId } from '../../monsters/guide/nudges';
import { partsOf, type Monster, type Nudge } from '../../monsters/model';
import { numbersOf } from '../../monsters/numbers';

/** The fields of the form where he sets a number himself. */
export const OWN_HIT_POINTS_ID = 'own-hit-points';
export const OWN_ARMOR_CLASS_ID = 'own-armor-class';

/** What he has set himself, which a nudge can't change, and the field for it. */
function ownNumber(m: Monster, id: NudgeId): { name: string; is: string; fieldId: string } | null {
  const { armorClass, hitPoints } = numbersOf(m);
  if (id === 'tough' && m.own.hitPoints !== undefined) {
    const { average, dice } = hitPoints;
    return { name: 'Hit Points', is: dice ? `${average} (${dice})` : `${average}`, fieldId: OWN_HIT_POINTS_ID };
  }
  if (id === 'armor' && m.own.armorClass !== undefined) return { name: 'Armor Class', is: `${armorClass}`, fieldId: OWN_ARMOR_CLASS_ID };
  return null;
}

/** A little more or a little less than its danger gives it, and what that did. `onField` goes to a field of the form. */
export function Nudges({ monster, onChange, onField }: { monster: Monster; onChange(m: Monster): void; onField(id: string): void }) {
  const id = useId();
  const hasOwnDamage = partsOf(monster).some((p) => p.attack?.own?.dice !== undefined);
  return (
    <div class="nudges">
      {NUDGES.map((n) => {
        const own = ownNumber(monster, n.id);
        const nudge = (by: Nudge, words: string) => {
          const on = monster.nudges[n.id] === by;
          return (
            <button type="button" aria-pressed={on} onClick={() => onChange(withNudge(monster, n.id, on ? 0 : by))}>
              {words}
            </button>
          );
        };
        return (
          <fieldset key={n.id} class="field guide-question" aria-describedby={`${id}-${n.id}`}>
            <legend>{n.question}</legend>
            {own ? (
              <>
                <p id={`${id}-${n.id}`}>
                  You set its {own.name} yourself: {own.is}. It stays that way, however dangerous it gets.
                </p>
                <button type="button" onClick={() => onField(own.fieldId)}>
                  Change its {own.name}
                </button>
              </>
            ) : (
              <>
                <div class="tags">
                  {nudge(-1, n.less)}
                  {nudge(1, n.more)}
                </div>
                <p class="nudge-says" id={`${id}-${n.id}`} aria-live="polite">
                  {nudgeSays(monster, n)}
                </p>
                {n.id === 'hits' && hasOwnDamage && <p class="note">Damage that you set yourself stays as you set it.</p>}
              </>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
