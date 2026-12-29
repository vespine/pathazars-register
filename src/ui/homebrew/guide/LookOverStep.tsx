import { useMemo, useRef } from 'preact/hooks';
import { newCharacter } from '../../../character/model';
import { buildLibrary } from '../../../content';
import { HOW_OFTEN, howOftenOf } from '../../../homebrew/guide/howOften';
import { lookOver, type Remark } from '../../../homebrew/guide/lookOver';
import type { Homebrew } from '../../../homebrew/model';
import { forSheet } from '../../../homebrew/onSheet';
import { derive } from '../../../rules/derive';
import type { Feature, Species } from '../../../rules/types';
import { requestPersistence } from '../../../storage/db';
import { FeatureText } from '../../FeatureText';
import { keep } from '../../unsaved';
import { guideHref, sheetHref } from '../../useRoute';
import { goToTrait } from './moving';
import { WordList } from './WhatItMeans';

type SpeciesRecord = Extract<Homebrew, { kind: 'species' }>;

export function LookOverStep({ homebrew }: { homebrew: SpeciesRecord }) {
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
  const picks = species.choices.map((c) => c.label);
  return (
    <>
      <section class="panel looked-over" aria-labelledby="looked-over-title">
        <h3 id="looked-over-title">{species.name}</h3>
        {item.description?.trim() && <p class="own-words">“{item.description.trim()}”</p>}
        <p>{facts.join(' · ')}</p>
        {picks.length > 0 && <p class="note">You pick on the sheet: {picks.join(', ')}.</p>}
        {species.features.map((f) => (
          <Trait key={f.id} feature={f} />
        ))}
      </section>
      <ul class="remarks" aria-label="How it compares">
        {lookOver(item).map((r, i) => (
          <li key={i} class={r.fine ? 'remark fine' : 'remark'}>
            <p>{r.text}</p>
            <Where remark={r} species={item} />
          </li>
        ))}
      </ul>
      <button type="button" class="primary" onClick={makeCharacter}>
        Make a character with it
      </button>
    </>
  );
}

function Trait({ feature: f }: { feature: Feature }) {
  const often = HOW_OFTEN.find((o) => o.id === howOftenOf(f.tracker));
  return (
    <details class="feature">
      <summary>
        {f.name} {often && <small>{often.name}</small>}
      </summary>
      <FeatureText text={f.text} />
      <WordList text={f.text} />
    </details>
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
  const name = species.features.find((f) => f.id === r.featureId)?.name.trim();
  return (
    <button type="button" onClick={() => goToTrait(species.id, r.featureId!)}>
      {r.id === 'nameless' ? 'Give it a name' : `Change ${name || 'it'}`}
    </button>
  );
}
