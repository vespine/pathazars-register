import type { ComponentChildren } from 'preact';
import type { Character } from '../character/model';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import type { ActiveChoice, Sheet, TrackerNow } from '../rules/derive';
import { Expert } from './AbilityPanel';
import { OnlyNumbers, tooManyBoxes } from './boxes';
import { FeatureText, PickTexts } from './FeatureText';
import {
  ABILITY_NAMES, armorCosts, columnText, contentName, hasBoxes, pickedText, restNotes, signed, stillToChoose, trainingText,
} from './format';
import { useLibrary } from './LibraryContext';
import { fitOnPageOne, LONG_NAME, lostToNames, lostToWorn, textHeight, trackerHeight } from './pageOne';
import { Blank, MOST_BLANKS, Stat, TickBoxes, Unmade, WriteCount } from './printParts';
import { PrintSpells } from './spells/PrintSpells';

/** Kinds of choice whose picks are already printed under equipment or proficiencies. Spells have a page of their own. */
const SHOWN_ELSEWHERE: ActiveChoice['choice']['kind'][] = ['equipment', 'language', 'tool'];

/** What page 1 had no room for shares a sheet with the spells if it is no higher than this, in millimetres. */
const LITTLE_LEFT = 90;

/** The start of a name too long for the top of page 1. All of it is on the next page. */
const shorten = (name: string) => (name.length > 60 ? `${name.slice(0, 59)}…` : name);

/** A choice still to be made, with what is picked so far, and how many are left if that is more than the lines. */
function unmadeText(a: ActiveChoice): string {
  const left = a.count - a.chosen.length;
  return `${a.choice.label}${left > MOST_BLANKS ? ` (${left} more)` : ''}: ${pickedText(a)}`;
}

/** A part of page 1, with how high each of its items is in millimetres. */
interface Plan {
  title: string;
  items: { height: number; node: ComponentChildren }[];
}

interface Section {
  title: string;
  items: ComponentChildren[];
  /** How many of them go on page 1. */
  fitted: number;
}

/** The paper copy. Hidden on screen; print.css shows it, and nothing else, on paper. */
export function PrintSheet({ character: c, sheet, describeSpells }: {
  character: Character;
  sheet: Sheet;
  /** Prints what each spell does. */
  describeSpells: boolean;
}) {
  const library = useLibrary();
  const choices = sheet.choices.filter((a) => a.choice.kind !== 'spell');
  const unmade = choices.filter(stillToChoose);
  const made = choices.filter(
    (a) => a.chosen.length > 0 && !unmade.includes(a) && !SHOWN_ELSEWHERE.includes(a.choice.kind),
  );
  // Those of the class and subclass come first, as he uses them most.
  const lessUsed = [c.speciesId, c.backgroundId];
  const trackers = sheet.features
    .flatMap(({ key, feature, tracker }) =>
      feature.tracker && tracker
        ? [{ key, tracker: feature.tracker, max: tracker.max, later: lessUsed.includes(key.split(':')[0]!) }]
        : [],
    )
    .sort((a, b) => Number(a.later) - Number(b.later));
  const onlyNumbers = tooManyBoxes(sheet);
  const boxes = trackers.filter((t) => !onlyNumbers && hasBoxes(t.tracker, t.max));
  const counts = trackers.filter((t) => !boxes.includes(t));
  const armor = contentName(library.armor, c.armorId);
  const category = library.armor.find((a) => a.id === c.armorId)?.category;
  const notTrained = ' (not trained)';
  const armorNotes =
    (category && !sheet.trained.armor.includes(category) ? notTrained : '') +
    armorCosts(sheet).map((cost) => ` (${cost})`).join('');
  const shield = c.shield && `Shield${sheet.trained.shields ? '' : notTrained}`;
  const worn = [armor && armor + armorNotes, shield].filter(Boolean).join(', ');

  const p = sheet.proficiencies;
  const proficiencyLines = [
    ['Weapons', trainingText('weapons', sheet)],
    ['Armour', trainingText('armor', sheet)],
    ['Tools', trainingText('tools', sheet)],
    ['Languages', p.languages.join(', ')],
  ] as const;

  // In the order they get room on page 1, which is not the order they are printed in.
  const planned: Plan[] = [
    {
      title: 'Proficiencies',
      items: proficiencyLines.map(([label, text]) => ({
        height: textHeight(`${label} ${text}`),
        node: <Line key={label} label={label}>{text}</Line>,
      })),
    },
    {
      title: 'Tick when used',
      items: boxes.map(({ key, tracker, max }) => ({
        height: trackerHeight(tracker, max),
        node: (
          <Uses key={key} tracker={tracker}>
            <TickBoxes count={max ?? 0} />
          </Uses>
        ),
      })),
    },
    {
      title: 'Keep count',
      items: counts.map(({ key, tracker, max }) => ({
        height: trackerHeight(tracker, null),
        node: (
          <Uses key={key} tracker={tracker}>
            <WriteCount of={tracker.max === null ? undefined : (max ?? <Blank />)} />
          </Uses>
        ),
      })),
    },
    {
      title: 'Still to choose',
      items: unmade.map((a) => ({
        // The lines to write on share what the text leaves.
        height: textHeight(`${unmadeText(a)} ${'x'.repeat(12)}`) + 1,
        node: <Unmade key={a.key} choice={a} text={unmadeText(a)} />,
      })),
    },
    {
      title: 'Equipment',
      items: sheet.equipment.map((text) => ({ height: textHeight(text), node: <p key={text}>{text}</p> })),
    },
    // Last, because picks are printed again with their features and equipment isn't.
    {
      title: 'Choices',
      items: made.map((a) => ({
        height: textHeight(`${a.choice.label} ${pickedText(a)}`),
        node: (
          <Line key={a.key} label={a.choice.label}>
            {pickedText(a)}
          </Line>
        ),
      })),
    },
  ];
  const speciesName = contentName(library.species, c.speciesId) ?? '';
  const className = contentName(library.classes, c.classId) ?? '';
  const backgroundName = contentName(library.backgrounds, c.backgroundId) ?? '';
  const names = [speciesName, className, backgroundName];
  const lost = lostToNames(c.name.trim(), names.map(shorten)) + lostToWorn(worn);
  // The Equipment heading is printed even with nothing chosen, over the armour worn.
  const emptyHeadings = sheet.equipment.length === 0 ? 1 : 0;
  // Both kinds of tracker of the class get room before any of the others.
  const turns = planned.map((x, section) => ({ section, upTo: x.items.length }));
  const own = [boxes, counts].map((of, i) => ({ section: i + 1, upTo: of.filter((t) => !t.later).length }));
  turns.splice(1, 0, ...own);
  const fitted = fitOnPageOne(planned.map((x) => x.items.map((item) => item.height)), lost, emptyHeadings, turns);
  const sections = planned.map((x, i) => ({ title: x.title, items: x.items.map((item) => item.node), fitted: fitted[i]! }));
  const proficiencies = sections.find((x) => x.title === 'Proficiencies')!;
  const equipment = sections.find((x) => x.title === 'Equipment')!;
  const left = planned.flatMap((x, i) => x.items.slice(fitted[i])).reduce((sum, item) => sum + item.height, 0);
  const longNames = names.filter((name) => name !== shorten(name));
  const continued = [
    { title: 'Names', items: longNames.map((name) => <p key={name}>{name}</p>), fitted: 0 },
    ...sections.filter((x) => x !== equipment),
    equipment,
  ].filter((x) => x.fitted < x.items.length);

  return (
    <article class="print-sheet" hidden>
      <div class="print-front">
        <p class="print-app">Pathazar's Register of Adventurers</p>
        <header class="print-who">
          <Field label="Name" value={c.name.trim()} long={c.name.trim().length > LONG_NAME} />
          <Field label="Level" value={String(c.level)} />
          <Field label="Species" value={shorten(speciesName)} long={speciesName.length > LONG_NAME} />
          <Field label="Class" value={shorten(className)} long={className.length > LONG_NAME} />
          <Field label="Background" value={shorten(backgroundName)} long={backgroundName.length > LONG_NAME} />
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
                  <span>
                    {s.name}
                    {s.expert && <> <Expert /></>}
                  </span>
                  <small>{s.ability.toUpperCase()}</small>
                </li>
              ))}
            </ul>
            <p class="print-key">
              ● proficient, ○ not proficient{sheet.skills.some((s) => s.expert) && ', ★\u00a0Expertise'}
            </p>
          </section>

          <div>
            {sections.filter((x) => x !== equipment && x !== proficiencies).map((x) => <PageOneSection key={x.title} section={x} />)}
            <PageOneSection section={proficiencies} />
            <section class="print-equipment">
              <h2>Equipment</h2>
              <Line label="Armour worn">{worn || 'None'}</Line>
              {equipment.items.slice(0, equipment.fitted)}
              {equipment.fitted < equipment.items.length && <Pointer />}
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

      {continued.length > 0 && (
        <div class="print-more">
          {continued.map((x) => (
            <section key={x.title}>
              <h2>{x.title} (continued)</h2>
              {x.items.slice(x.fitted)}
            </section>
          ))}
        </div>
      )}

      <OnlyNumbers.Provider value={onlyNumbers}>
        <PrintSpells sheet={sheet} describe={describeSpells} ownSheet={left > LITTLE_LEFT || continued.length === 0} />
      </OnlyNumbers.Provider>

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

const Pointer = () => <p class="print-pointer">More on the next page.</p>;

const PageOneSection = ({ section: { title, items, fitted } }: { section: Section }) =>
  items.length === 0 ? null : (
    <section>
      <h2>{title}</h2>
      {items.slice(0, fitted)}
      {fitted < items.length && <Pointer />}
    </section>
  );

const Mark = ({ on }: { on: boolean }) => <span class="print-mark">{on ? '●' : '○'}</span>;

function Field(p: { label: string; value: string | undefined; long?: boolean }) {
  return (
    <div class={p.long ? 'print-field print-long' : 'print-field'}>
      <span class="print-value">{p.value || <Blank />}</span>
      <span class="print-label">{p.label}</span>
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

function Uses({ tracker, children }: { tracker: TrackerNow; children: ComponentChildren }) {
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
