import { useMemo } from 'preact/hooks';
import { partOf } from '../../../../homebrew/backgroundParts';
import { lookOverBackground, type BackgroundRemark } from '../../../../homebrew/guide/background/lookOver';
import type { Homebrew } from '../../../../homebrew/model';
import { forSheet } from '../../../../homebrew/onSheet';
import type { Background } from '../../../../rules/types';
import { useLibrary } from '../../../LibraryContext';
import { guideHref } from '../../../useRoute';
import { Trait } from '../LookOverStep';
import { MakeCharacter } from '../MakeCharacter';

type BackgroundRecord = Extract<Homebrew, { kind: 'background' }>;

/** What the button beside a remark says. */
const GO: Record<Exclude<BackgroundRemark['id'], 'nameless'>, string> = {
  skills: 'Go to the skills',
  tool: 'Go to the tools',
  abilities: 'Go to the abilities',
  feat: 'Go to the knacks',
  equipment: 'Go to the shop',
};
const goWords = ({ id, step }: BackgroundRemark): string =>
  id !== 'nameless' ? GO[id] : step === 1 ? 'Give it a name' : 'Go to the knack';

export function BackgroundLookOver({ homebrew }: { homebrew: BackgroundRecord }) {
  const { skills } = useLibrary();
  const { id, item } = homebrew;
  const b = useMemo(() => forSheet(homebrew) as Background, [homebrew]);
  const boosts = partOf(b, 'abilityBoost');
  const sets = partOf(b, 'equipment')?.options ?? [];
  const facts = [
    ['Skills', item.skills.map((s) => skills.find((known) => known.id === s)?.name ?? s).join(', ')],
    [item.tools.length > 1 ? 'Tools' : 'Tool', item.tools.join(', ')],
    ['You can raise', boosts?.options.map((o) => o.name).join(', ')],
    ['You start with', sets.map((o) => o.text).join('; or ')],
    ['You pick on the sheet', b.choices.filter((c) => c !== boosts && c.kind !== 'equipment' && c.options.length > 0).map((c) => c.label).join(', ')],
  ] as const;
  return (
    <>
      <section class="panel looked-over" aria-labelledby="looked-over-title">
        <h3 id="looked-over-title">{b.name}</h3>
        {item.description?.trim() && <p class="own-words">“{item.description.trim()}”</p>}
        <dl class="old-life">
          {facts.map(([name, words]) =>
            words ? (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{words}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {b.features.map((f) => (
          <Trait key={f.id} feature={f} />
        ))}
      </section>
      <ul class="remarks" aria-label="How it compares">
        {lookOverBackground(item).map((r, i) => (
          <li key={i} class={r.fine ? 'remark fine' : 'remark'}>
            <p>{r.text}</p>
            {!r.fine && (
              <a class="button" href={guideHref(id, r.step)}>
                {goWords(r)}
              </a>
            )}
          </li>
        ))}
      </ul>
      <MakeCharacter with={{ backgroundId: id }} />
    </>
  );
}
