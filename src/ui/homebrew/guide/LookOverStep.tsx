import { useMemo, useRef, useState } from 'preact/hooks';
import { newCharacter } from '../../../character/model';
import { buildLibrary } from '../../../content';
import { howOftenOf, withLimit, type HowOften } from '../../../homebrew/guide/howOften';
import { oftenNameOf } from '../../../homebrew/guide/labels';
import { lookOver, type Remark } from '../../../homebrew/guide/lookOver';
import type { Homebrew } from '../../../homebrew/model';
import { forSheet } from '../../../homebrew/onSheet';
import { derive } from '../../../rules/derive';
import type { Feature, Species } from '../../../rules/types';
import { requestPersistence } from '../../../storage/db';
import { FeatureText } from '../../FeatureText';
import { keep } from '../../unsaved';
import { guideHref, sheetHref } from '../../useRoute';
import { HowOftenField } from '../HowOftenField';
import { goToTrait } from './moving';
import { WordList } from './WhatItMeans';

type SpeciesRecord = Extract<Homebrew, { kind: 'species' }>;

export function LookOverStep({ homebrew, onChange }: { homebrew: SpeciesRecord; onChange(features: Feature[]): void }) {
  const { id, item } = homebrew;
  const species = useMemo(() => forSheet(homebrew) as Species, [homebrew]);
  // With what its traits add, as on the sheet.
  const speed = useMemo(() => derive({ ...newCharacter(), speciesId: id }, buildLibrary([homebrew])).speed, [homebrew]);
  const leaving = useRef(false);
  const makeCharacter = async () => {
    if (leaving.current) return;
    leaving.current = true;
    void requestPersistence();
    const c = { ...newCharacter(), speciesId: id };
    // If this fails, the sheet says so.
    await keep(c).catch(() => {});
    location.hash = sheetHref(c.id);
  };
  const facts = [
    species.creatureType.trim(),
    species.size && `Size: ${species.size}`,
    `Speed: ${speed} feet`,
  ].filter(Boolean);
  const picks = [...species.choices, ...species.features.flatMap((f) => f.choices ?? [])]
    .filter((c) => Object.values(c.count).some((n) => n > 0))
    .map((c) => c.label);
  const remarks = lookOver(item);
  // Those that lacked a limit as he came here. Each stays until he leaves, so that he can change his mind.
  const [lacked] = useState(() => remarks.filter((r) => r.id === 'limit').map((r) => r.featureId));
  return (
    <>
      <section class="panel looked-over" aria-labelledby="looked-over-title">
        <h3 id="looked-over-title">{species.name}</h3>
        {item.description?.trim() && <p class="own-words">“{item.description.trim()}”</p>}
        <p>{facts.join(' · ')}</p>
        {picks.length > 0 && <p class="note">You pick on the sheet: {[...new Set(picks)].join(', ')}.</p>}
        {species.features.map((f) => (
          <Trait key={f.id} feature={f} />
        ))}
      </section>
      <ul class="remarks" aria-label="How it compares">
        {remarks.filter((r) => r.id !== 'limit').map((r, i) => (
          <li key={i} class={r.fine ? 'remark fine' : 'remark'}>
            <p>{r.text}</p>
            <Where remark={r} species={item} />
          </li>
        ))}
        {item.features
          .filter((f) => lacked.includes(f.id))
          .map((f) => (
            <Limit
              key={f.id}
              feature={f}
              remark={remarks.find((r) => r.id === 'limit' && r.featureId === f.id)}
              onChange={(often) => onChange(item.features.map((other) => (other === f ? withLimit(f, often) : other)))}
            />
          ))}
      </ul>
      <button type="button" class="primary" onClick={makeCharacter}>
        Make a character with it
      </button>
    </>
  );
}

function Trait({ feature: f }: { feature: Feature }) {
  const notes = [oftenNameOf(f), f.level > 1 && `From level ${f.level}`].filter(Boolean);
  return (
    <details class="feature">
      <summary>
        {f.name} {notes.length > 0 && <small>{notes.join(' · ')}</small>}
      </summary>
      <FeatureText text={f.text} />
      <WordList text={f.text} />
    </details>
  );
}

/** A trait that lacked a limit, which he can give it here. */
function Limit({ feature: f, remark, onChange }: { feature: Feature; remark: Remark | undefined; onChange(often: HowOften): void }) {
  const name = f.name.trim() || 'Unnamed trait';
  const often = oftenNameOf(f)?.toLowerCase();
  return (
    <li class={remark ? 'remark' : 'remark fine'} aria-label={name}>
      <p aria-live="polite">{remark ? remark.text : `${name} can be used ${often}. Good choice.`}</p>
      <HowOftenField value={howOftenOf(f.tracker) ?? 'always'} offered={['always', 'few', 'once']} good="few" onChange={onChange} />
    </li>
  );
}

/** Takes him to where he can change what a remark is about. */
function Where({ remark: r, species }: { remark: Remark; species: Species }) {
  if (r.fine) return null;
  if (r.id === 'count' || r.id === 'speed') {
    return (
      <a class="button" href={guideHref(species.id, r.id === 'count' ? 3 : 2)}>
        {r.id === 'count' ? 'Go to the traits' : 'Change the Speed'}
      </a>
    );
  }
  return (
    <button type="button" onClick={() => goToTrait(species.id, r.featureId!)}>
      Give it a name
    </button>
  );
}
