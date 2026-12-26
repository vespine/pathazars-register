import type { ComponentChildren } from 'preact';
import type { Character } from '../character/model';
import { library } from '../content';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import type { ActiveChoice, Sheet, SheetFeature } from '../rules/derive';
import { ABILITY_NAMES, pickedText, restNotes, signed } from './format';

/** Kinds of choice whose picks are already printed under equipment or proficiencies. */
const SHOWN_ELSEWHERE: ActiveChoice['choice']['kind'][] = ['equipment', 'language', 'tool'];

/** Roughly how many characters of feature text fit on one page, and how many a heading displaces. */
const ONE_PAGE = 4900;
const HEADING = 100;

const nameIn = (items: { id: string; name: string }[], id: string | null) =>
  items.find((i) => i.id === id)?.name;

/** The paper copy. Hidden on screen; print.css shows it, and nothing else, on paper. */
export function PrintSheet({ character: c, sheet }: { character: Character; sheet: Sheet }) {
  const made = sheet.choices.filter((a) => a.chosen.length > 0 && !SHOWN_ELSEWHERE.includes(a.choice.kind));
  const unmade = sheet.holes.filter((h) => h.choiceKey);
  const trackers = sheet.features.filter((f) => f.tracker);
  const armor = c.armorId === null ? undefined : (nameIn(library.armor, c.armorId) ?? 'Not in this version');
  const worn = [armor, c.shield && 'Shield'].filter(Boolean).join(', ');

  // Notes take what is left of the page, or a third of the last page after longer text.
  const long = sheet.features.reduce((sum, f) => sum + HEADING + f.feature.text.length, 0) > ONE_PAGE;
  const end = (
    <>
      <section class="print-notes">
        <h2>Notes</h2>
        <Lines />
      </section>
      <footer>
        {ATTRIBUTION} {DISCLAIMER}
      </footer>
    </>
  );

  return (
    <article class="print-sheet" hidden>
      <div class="print-front print-page">
        <p class="print-app">Pathazar's Register of Adventurers</p>
        <header class="print-who">
          <Field label="Name" value={c.name.trim()} long={c.name.trim().length > 30} />
          <Field label="Level" value={String(c.level)} />
          <Field label="Species" value={nameIn(library.species, c.speciesId)} />
          <Field label="Class" value={nameIn(library.classes, c.classId)} />
          <Field label="Background" value={nameIn(library.backgrounds, c.backgroundId)} />
        </header>

        <div class="print-abilities">
          {ABILITY_NAMES.map(([id, name]) => {
            const { score, mod, save, saveProficient } = sheet.abilities[id];
            return (
              <div class="print-box" key={id}>
                <h2>{name}</h2>
                <p class="print-big">{mod === null ? <Blank /> : signed(mod)}</p>
                <p>Score {score ?? <Blank />}</p>
                <p>
                  <Mark on={saveProficient} /> Save {save === null ? <Blank /> : signed(save)}
                </p>
              </div>
            );
          })}
        </div>

        <div class="print-numbers">
          <Stat label="Armour Class" value={sheet.ac} />
          <div class="print-box print-hp">
            <h2>Hit Points</h2>
            <p>Maximum {sheet.hpMax === null ? <Blank /> : <strong>{sheet.hpMax}</strong>}</p>
            <p>
              Current <span class="write-in" />
            </p>
          </div>
          <Stat label="Hit Dice" value={sheet.hitDice} />
          <Stat label="Initiative" value={sheet.initiative === null ? null : signed(sheet.initiative)} />
          <Stat label="Speed" value={sheet.speed === null ? null : `${sheet.speed} ft`} />
          <Stat label="Proficiency Bonus" value={signed(sheet.proficiencyBonus)} />
        </div>

        <div class="print-columns">
          <section>
            <h2>Skills</h2>
            <ul class="print-skills">
              {sheet.skills.map((s) => (
                <li key={s.id} class={s.proficient ? 'print-proficient' : undefined}>
                  <Mark on={s.proficient} />
                  <span class="print-bonus">{s.bonus === null ? <Blank /> : signed(s.bonus)}</span>
                  <span>{s.name}</span>
                  <small>{s.ability.toUpperCase()}</small>
                </li>
              ))}
            </ul>
            <p class="print-key">● proficient, ○ not proficient</p>
          </section>

          <div>
            {trackers.length > 0 && (
              <section>
                <h2>Tick when used</h2>
                {trackers.map((f) => (
                  <Uses key={f.key} feature={f.feature} tracker={f.tracker} />
                ))}
              </section>
            )}
            {unmade.length > 0 && (
              <section>
                <h2>Still to choose</h2>
                {unmade.map((h) => (
                  <p class="print-unmade" key={h.id}>
                    <span>{h.label}:</span>
                    {Array.from({ length: h.missing }, (_, i) => (
                      <Blank key={i} />
                    ))}
                  </p>
                ))}
              </section>
            )}
            {made.length > 0 && (
              <section>
                <h2>Choices</h2>
                {made.map((a) => (
                  <Line key={a.key} label={a.choice.label}>
                    {pickedText(a)}
                  </Line>
                ))}
              </section>
            )}
            <section>
              <h2>Proficiencies</h2>
              <Line label="Weapons">{sheet.proficiencies.weapons.join(', ')}</Line>
              <Line label="Armour">{sheet.proficiencies.armor.join(', ')}</Line>
              <Line label="Tools">{sheet.proficiencies.tools.join(', ')}</Line>
              <Line label="Languages">{sheet.proficiencies.languages.join(', ')}</Line>
            </section>
            <section class="print-equipment">
              <h2>Equipment</h2>
              <Line label="Armour worn">{worn || 'None'}</Line>
              {sheet.equipment.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {/* For what is found along the way. */}
              <Lines />
            </section>
          </div>
        </div>
        {sheet.features.length === 0 && end}
      </div>

      {sheet.features.length > 0 && (
        <section class={long ? 'print-features' : 'print-features print-page'}>
          <h2>Features</h2>
          <div class="print-feature-columns">
            {sheet.features.map((f) => (
              <section key={f.key}>
                <h3>
                  {f.feature.name} <small>{f.sourceName}</small>
                </h3>
                <p class="print-text">{f.feature.text}</p>
              </section>
            ))}
          </div>
          {end}
        </section>
      )}
    </article>
  );
}

/** A line to write on, where something is still missing. */
const Blank = () => <span class="blank" />;

const Mark = ({ on }: { on: boolean }) => <span class="print-mark">{on ? '●' : '○'}</span>;

function Field(p: { label: string; value: string | undefined; long?: boolean }) {
  return (
    <div class={p.long ? 'print-field print-long' : 'print-field'}>
      <span class="print-value">{p.value || <Blank />}</span>
      <span class="print-label">{p.label}</span>
    </div>
  );
}

function Stat(p: { label: string; value: string | number | null }) {
  return (
    <div class="print-box">
      <h2>{p.label}</h2>
      <p class="print-big">{p.value ?? <Blank />}</p>
    </div>
  );
}

function Line(p: { label: string; children: ComponentChildren }) {
  return (
    <p class="print-line">
      <strong>{p.label}</strong> {p.children || <Blank />}
    </p>
  );
}

function Uses({ feature, tracker }: Pick<SheetFeature, 'feature' | 'tracker'>) {
  if (!feature.tracker || !tracker) return null;
  return (
    <div class="print-uses">
      <strong>{feature.tracker.name}</strong>
      <span class="tick-boxes">
        {Array.from({ length: tracker.max }, (_, i) => (
          <span class="tick-box" key={i} />
        ))}
      </span>
      <small>{restNotes(feature.tracker)}</small>
    </div>
  );
}

/** More ruled lines than any page has room for. The stylesheet cuts them to the space there is. */
function Lines() {
  return (
    <div class="print-lines">
      {Array.from({ length: 12 }, (_, i) => (
        <div class="rule" key={i} />
      ))}
    </div>
  );
}
