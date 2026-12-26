import type { ComponentChildren } from 'preact';
import type { Character } from '../character/model';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import type { ActiveChoice, Sheet } from '../rules/derive';
import type { Tracker } from '../rules/types';
import { FeatureText, PickTexts } from './FeatureText';
import { ABILITY_NAMES, columnText, contentName, hasBoxes, pickedText, restNotes, signed, STEALTH_NOTE } from './format';
import { useLibrary } from './LibraryContext';

/** Kinds of choice whose picks are already printed under equipment or proficiencies. */
const SHOWN_ELSEWHERE: ActiveChoice['choice']['kind'][] = ['equipment', 'language', 'tool'];

/** The paper copy. Hidden on screen; print.css shows it, and nothing else, on paper. */
export function PrintSheet({ character: c, sheet }: { character: Character; sheet: Sheet }) {
  const library = useLibrary();
  const unmade = sheet.choices.filter((a) => a.chosen.length < a.count);
  const made = sheet.choices.filter((a) => !unmade.includes(a) && !SHOWN_ELSEWHERE.includes(a.choice.kind));
  const trackers = sheet.features.flatMap(({ key, feature, tracker }) =>
    feature.tracker && tracker ? [{ key, tracker: feature.tracker, max: tracker.max }] : [],
  );
  const boxes = trackers.filter((t) => hasBoxes(t.tracker, t.max));
  const counts = trackers.filter((t) => !boxes.includes(t));
  const armor = contentName(library.armor, c.armorId);
  const worn = [armor && sheet.stealthDisadvantage ? `${armor} (${STEALTH_NOTE})` : armor, c.shield && 'Shield'].filter(Boolean).join(', ');

  return (
    <article class="print-sheet" hidden>
      <div class="print-front">
        <p class="print-app">Pathazar's Register of Adventurers</p>
        <header class="print-who">
          <Field label="Name" value={c.name.trim()} long={c.name.trim().length > 30} />
          <Field label="Level" value={String(c.level)} />
          <Field label="Species" value={contentName(library.species, c.speciesId)} />
          <Field label="Class" value={contentName(library.classes, c.classId)} />
          <Field label="Background" value={contentName(library.backgrounds, c.backgroundId)} />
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
          <Stat label="Speed" value={sheet.speed === null ? null : `${sheet.speed} ft`}>
            <p>Size: {sheet.size ?? <Blank />}</p>
          </Stat>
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
            {boxes.length > 0 && (
              <section>
                <h2>Tick when used</h2>
                {boxes.map(({ key, tracker, max }) => (
                  <Uses key={key} tracker={tracker}>
                    <span class="tick-boxes">
                      {Array.from({ length: max ?? 0 }, (_, i) => (
                        <span class="tick-box" key={i} />
                      ))}
                    </span>
                  </Uses>
                ))}
              </section>
            )}
            {counts.length > 0 && (
              <section>
                <h2>Keep count</h2>
                {counts.map(({ key, tracker, max }) => (
                  <Uses key={key} tracker={tracker}>
                    <span class="print-count">
                      <Blank />
                      {tracker.max !== null && <> of {max ?? <Blank />}</>}
                    </span>
                  </Uses>
                ))}
              </section>
            )}
            {unmade.length > 0 && (
              <section>
                <h2>Still to choose</h2>
                {unmade.map((a) => (
                  <p class="print-unmade" key={a.key}>
                    <span>
                      {a.choice.label}: {pickedText(a)}
                    </span>
                    {Array.from({ length: a.count - a.chosen.length }, (_, i) => (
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
              <Lines />
            </section>
          </div>
        </div>
        {/* On this page, so that they are not normally alone on an extra one. */}
        <section class="print-notes">
          <h2>Notes</h2>
          <Lines />
        </section>
        <footer>
          {ATTRIBUTION} {DISCLAIMER}
        </footer>
      </div>

      {sheet.features.length > 0 && (
        <section class="print-features">
          <h2>Features</h2>
          <div class="print-feature-columns">
            {sheet.features.map((f) => (
              <section key={f.key}>
                <h3>
                  {f.feature.name} {f.column && <><strong>{columnText(f.column)}</strong> </>}
                  <small>{f.sourceName}</small>
                </h3>
                <FeatureText text={f.feature.text} />
                <PickTexts picks={f.picks} />
              </section>
            ))}
          </div>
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

function Stat(p: { label: string; value: string | number | null; children?: ComponentChildren }) {
  return (
    <div class="print-box">
      <h2>{p.label}</h2>
      <p class="print-big">{p.value ?? <Blank />}</p>
      {p.children}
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

function Uses({ tracker, children }: { tracker: Tracker; children: ComponentChildren }) {
  return (
    <div class="print-uses">
      <strong>{tracker.name}</strong>
      {children}
      <small>{restNotes(tracker)}</small>
    </div>
  );
}

/** More ruled lines than page 1 has room for. The stylesheet cuts them to the space that is left. */
const Lines = () => (
  <div class="print-lines">
    {Array.from({ length: 20 }, (_, i) => (
      <div class="rule" key={i} />
    ))}
  </div>
);
