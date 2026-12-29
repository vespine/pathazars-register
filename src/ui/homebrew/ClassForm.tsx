import { newInnerId } from '../../homebrew/model';
import { itemName } from '../../homebrew/onSheet';
import { subclassLevel } from '../../homebrew/usualParts';
import type { Ability, Choice, ClassDef, Library } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { CountField } from './ChoiceEditor';
import { EquipmentEditor } from './EquipmentEditor';
import { Block, NamesField, SelectField, TextField, TickBoxes } from './fields';
import { Hint } from './Hints';
import { ItemChoices } from './ItemChoices';
import { LevelTable } from './LevelTable';
import { NumberField } from './NumberField';
import { ArmorTicks } from './TrainingEditor';

/** The Hit Points that each Hit Die gives at every level after the first. */
const FIXED_HP: Record<string, number> = { 6: 4, 8: 5, 10: 6, 12: 7 };
const HIT_DICE = Object.keys(FIXED_HP).map((die) => [die, `d${die}`] as const);
const SAVES = 2;
/** The highest score a character can start with. */
const HIGHEST_START = 20;
const STANDARD_SCORES: Record<Ability, number> = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

/** What these choices are like when he first fills them in. The label follows the class's name. */
const START = {
  skill: { label: '', count: { 1: 2 }, kind: 'skill', options: [] },
  equipment: { label: '', count: { 1: 1 }, kind: 'equipment', options: [] },
} satisfies Record<string, Omit<Choice, 'id'>>;

export function ClassForm({ cls, onChange }: { cls: ClassDef; onChange(c: ClassDef): void }) {
  const { skills, classes } = useLibrary();
  const change = (patch: Partial<ClassDef>) => onChange({ ...cls, ...patch });
  const { choices, suggestedScores, subclassesFrom } = cls;

  const skillChoice = choices.find((c) => c.kind === 'skill');
  const equipment = choices.find((c) => c.kind === 'equipment');
  /** The choice stays once made, even with no options, so that its id never changes. */
  const setChoice = (kind: keyof typeof START, old: Choice | undefined, patch: Partial<Choice>) =>
    old
      ? change({ choices: choices.map((c) => (c === old ? { ...old, ...patch } : c)) })
      : change({ choices: [...choices, { id: newInnerId(), ...START[kind], ...patch }] });

  const original = classes.find((c) => c.id === subclassesFrom)?.name;
  const alsoOffers =
    subclassesFrom !== undefined && subclassLevel(cls.features) !== undefined
      ? ` This class also offers the subclasses of ${original ? `the ${original}` : 'the class it was copied from'}.`
      : '';

  return (
    <>
      <section class="panel form-fields" aria-label="About the class">
        <TextField label="Name" value={cls.name} onChange={(name) => change({ name })} />
        <TextField
          label="Description"
          long
          note="Just for you. It isn't shown on the sheet."
          value={cls.description ?? ''}
          onChange={(description) => change({ description })}
        />
        <div class="amount">
          <SelectField
            label="Hit Die"
            value={String(cls.hitDie)}
            options={HIT_DICE}
            hint="hitDie"
            note="A bigger Hit Die means more Hit Points."
            onChange={(die) => change({ hitDie: Number(die), fixedHp: FIXED_HP[die] ?? cls.fixedHp })}
          />
        </div>
      </section>
      <section class="panel form-fields" aria-labelledby="training-title">
        <h2 id="training-title">Training</h2>
        <p class="note">What everyone in this class is good at from the start.</p>
        <TickBoxes
          label="Saving throws"
          hint="saves"
          note="Tick two."
          options={ABILITY_NAMES}
          ticked={cls.saves}
          most={SAVES}
          onChange={(saves) => change({ saves })}
        />
        <NamesField
          label="Weapons"
          hint="weapons"
          note="Such as Simple weapons, Martial weapons. Put a comma between them."
          names={cls.weapons}
          onChange={(weapons) => change({ weapons })}
        />
        <ArmorTicks hint="armor" armor={cls.armor} shields={cls.shields} onChange={change} />
        <NamesField label="Tools" hint="tool" names={cls.tools} onChange={(tools) => change({ tools })} />
        <SkillFields choice={skillChoice} skills={skills} onChange={(patch) => setChoice('skill', skillChoice, patch)} />
        <ItemChoices kind="class" item={cls} shown={[skillChoice, equipment]} onChange={(next) => change({ choices: next })} />
      </section>
      <EquipmentEditor
        note="Write out each choice. Most classes give a set of things, or some GP."
        options={equipment?.options ?? []}
        onChange={(options) => setChoice('equipment', equipment, { options })}
      />
      <SuggestedScores scores={suggestedScores} onChange={(scores) => change({ suggestedScores: scores })} />
      <LevelTable
        hint="levels"
        note={`Tap a feature to change it.${alsoOffers}`}
        features={cls.features}
        classChoices={choices}
        copyName={subclassesFrom === undefined ? undefined : itemName('class', cls.name)}
        onChange={(features) => change({ features })}
      />
    </>
  );
}

function SkillFields(p: { choice: Choice | undefined; skills: Library['skills']; onChange(patch: Partial<Choice>): void }) {
  const { count, options } = p.choice ?? START.skill;
  const steps = Object.values(count);
  const steady = Object.keys(count).join() === '1';
  const label = 'How many skills to pick';
  const most = Math.max(0, ...steps);
  return (
    <>
      <div class="field">
        {steady ? (
          <NumberField label={label} value={count[1]!} most={p.skills.length} onChange={(n) => p.onChange({ count: { 1: n } })} />
        ) : (
          <CountField label={label} count={count} onChange={(next) => p.onChange({ count: next })} />
        )}
        {options.length > 0 && most > options.length && (
          <p class="note">
            Only {options.length} {options.length === 1 ? 'is' : 'are'} ticked, so the sheet asks for {options.length}.
          </p>
        )}
        <Hint id="classSkills" of={label} />
      </div>
      <TickBoxes
        label="Skills to pick from"
        options={p.skills.map((s) => [s.id, s.name] as const)}
        ticked={options.map((o) => o.id)}
        onChange={(ticked) =>
          p.onChange({
            options: ticked.map(
              (id) => options.find((o) => o.id === id) ?? { id, name: p.skills.find((s) => s.id === id)?.name ?? id },
            ),
          })
        }
      />
    </>
  );
}

function SuggestedScores(p: { scores: ClassDef['suggestedScores']; onChange(scores: ClassDef['suggestedScores']): void }) {
  const { scores } = p;
  return (
    <section class="panel form-fields" aria-labelledby="scores-title">
      <h2 id="scores-title">Suggested ability scores</h2>
      <p class="note">“Use standard set” on the sheet fills these in. You can always change them there.</p>
      <Hint id="suggestedScores" of="Suggested ability scores" />
      {scores ? (
        <Block title="Suggested scores" ask onRemove={() => p.onChange(undefined)}>
          <div class="level-grid">
            {ABILITY_NAMES.map(([ability, name]) => (
              <NumberField
                key={ability}
                label={name}
                value={scores[ability]}
                least={1}
                most={HIGHEST_START}
                step={0}
                onChange={(n) => p.onChange({ ...scores, [ability]: n })}
              />
            ))}
          </div>
        </Block>
      ) : (
        <button type="button" class="add" onClick={() => p.onChange(STANDARD_SCORES)}>
          Add suggested scores
        </button>
      )}
    </section>
  );
}
