import { useId, useState } from 'preact/hooks';
import { DAMAGE_CARDS, MOVE_CARDS, WALK_CARDS } from '../../../monsters/guide/cards';
import { DAMAGE_TYPES, type DamageType, type Monster } from '../../../monsters/model';
import { inOrder } from '../../homebrew/fields';
import { withOwn } from '../../homebrew/guide/BodyStep';
import { Cards } from '../../homebrew/guide/Cards';
import type { GuideMemory } from '../../homebrew/guide/memory';

export function BodyQuestions(p: {
  monster: Monster;
  memory: GuideMemory;
  remember(change: Partial<GuideMemory>): void;
  onChange(change: Partial<Monster>): void;
}) {
  const { monster: m, memory } = p;
  const { speeds, shrugsOff } = m;
  const [first] = useState(speeds.walk);
  const toggleMove = (way: (typeof MOVE_CARDS)[number]) => {
    const { [way.value]: feet, ...rest } = speeds;
    if (feet !== undefined) p.remember({ speeds: { ...memory.speeds, [way.value]: feet } });
    p.onChange({ speeds: feet === undefined ? { ...speeds, [way.value]: memory.speeds?.[way.value] ?? way.feet } : rest });
  };
  const setHurts = (change: Partial<Monster['shrugsOff']>) => p.onChange({ shrugsOff: { ...shrugsOff, ...change } });
  return (
    <>
      <Cards
        question="How fast does it walk?"
        cards={withOwn(WALK_CARDS, first, `${first} feet`)}
        value={speeds.walk}
        onChange={(walk) => p.onChange({ speeds: { ...speeds, walk } })}
      />
      <fieldset class="field guide-question">
        <legend>Does it get about any other way?</legend>
        <div class="tags">
          {MOVE_CARDS.map((way) => (
            <button type="button" key={way.value} aria-pressed={speeds[way.value] !== undefined} onClick={() => toggleMove(way)}>
              {way.name} <small>{speeds[way.value] ?? memory.speeds?.[way.value] ?? way.feet} feet</small>
            </button>
          ))}
        </div>
      </fieldset>
      <Hurts
        question="What can’t hurt it at all?"
        note="None is fine. One or two is plenty."
        picked={shrugsOff.immune}
        barred={(type) => shrugsOff.hates.includes(type) && `It can’t stand ${type}, so that has to hurt. Tap it off below first.`}
        onChange={(immune) => setHurts({ immune })}
      />
      {shrugsOff.resists.length > 0 && <p class="note">These hurt it only half as much: {shrugsOff.resists.join(', ')}. You can change that in the whole form.</p>}
      <Hurts
        question="What can’t it stand?"
        note="These hurt it twice as much. Everybody has something."
        picked={shrugsOff.hates}
        barred={(type) => shrugsOff.immune.includes(type) && `${type} can’t hurt it at all, so it doesn’t mind it. Tap it off above first.`}
        onChange={(hates) => setHurts({ hates })}
      />
      <details class="what-it-means">
        <summary>What are all these kinds of hurt?</summary>
        <dl class="rules-words">
          {DAMAGE_CARDS.map(({ name, about }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{about}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

/** Kinds of hurt to tap on and off. A tap on one that is barred says why. */
function Hurts(p: {
  question: string;
  note: string;
  picked: DamageType[];
  barred(type: DamageType): string | false;
  onChange(picked: DamageType[]): void;
}) {
  const { picked } = p;
  const id = useId();
  const [refused, setRefused] = useState<DamageType | null>(null);
  const toggle = (type: DamageType) => {
    const on = picked.includes(type);
    if (!on && p.barred(type)) return setRefused(type);
    setRefused(null);
    p.onChange(inOrder([...DAMAGE_TYPES], on ? picked.filter((t) => t !== type) : [...picked, type]));
  };
  return (
    <fieldset class="field guide-question" aria-describedby={`${id}-note`}>
      <legend>{p.question}</legend>
      <p class="note" id={`${id}-note`}>
        {p.note}
      </p>
      <div class="tags">
        {DAMAGE_TYPES.map((type) => (
          <button
            type="button"
            key={type}
            aria-pressed={picked.includes(type)}
            aria-disabled={!picked.includes(type) && Boolean(p.barred(type))}
            onClick={() => toggle(type)}
          >
            {type}
          </button>
        ))}
      </div>
      <p class="card-why" role="status">
        {refused && p.barred(refused)}
      </p>
    </fieldset>
  );
}
