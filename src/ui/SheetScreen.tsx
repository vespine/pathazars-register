import { useState } from 'preact/hooks';
import type { Character } from '../character/model';
import { isHomebrewId } from '../homebrew/model';
import { clearPicks, editPicks } from '../rules/choices';
import { derive, rest, type ActiveChoice, type Hole } from '../rules/derive';
import { AbilityPanel, scoreFieldId } from './AbilityPanel';
import { ChoicePicker } from './ChoicePicker';
import { ChoiceRows } from './ChoiceRows';
import { EquipmentPanel } from './EquipmentPanel';
import { FeatureList } from './FeatureList';
import { ABILITY_NAMES } from './format';
import { HeaderFields } from './HeaderFields';
import { couldNotOpen } from './heldHomebrew';
import { focusHole, HolesPanel } from './HolesPanel';
import { useLibrary } from './LibraryContext';
import { NumbersPanel } from './NumbersPanel';
import { PrintSheet } from './PrintSheet';
import { SkillsPanel } from './SkillsPanel';
import { countedWithSpells } from './spells/counters';
import { goToSpells, hasSpells, SpellsPanel } from './spells/SpellsPanel';

interface OpenedChoice {
  key: string;
  /** The button that opened it, and the place of its hole in the list. */
  opener: Element | null;
  holeIndex: number;
}

/** The whole sheet. Whoever renders it keeps the character and saves it. */
export function SheetScreen(p: {
  character: Character;
  onChange(c: Character): void;
  /** Whether the paper copy has the text of his spells. */
  printSpellTexts?: boolean;
}) {
  const { character } = p;
  const library = useLibrary();
  const [opened, setOpened] = useState<OpenedChoice | null>(null);

  const sheet = derive(character, library);
  const cls = library.classes.find((k) => k.id === character.classId);
  const armor = library.armor.find((a) => a.id === character.armorId);
  const open = sheet.choices.find((a) => a.key === opened?.key);
  const otherChoices = sheet.choices.filter((a) => a.choice.kind !== 'equipment' && a.choice.kind !== 'spell');
  const spellsChosen = hasSpells(sheet) && sheet.choices.some((a) => a.choice.kind === 'spell' && a.chosen.length > 0);

  const withSpells = countedWithSpells(sheet, character.classId);

  const change = (patch: Partial<Character>) =>
    p.onChange({ ...character, ...patch, updatedAt: new Date().toISOString() });

  const use = (key: string, used: number) => change({ trackersUsed: { ...character.trackersUsed, [key]: used } });

  /** Whether it is homebrew that was deleted, as far as can be told, and not only homebrew that can't be opened now. */
  const isGone = (id: string) =>
    isHomebrewId(id) && !couldNotOpen(id) && !library.subclasses.some((sub) => sub.id === id);

  /** Takes back the pick, and forgets any that is gone: otherwise backups would warn about it for ever. */
  const pickNone = (active: ActiveChoice) => {
    const stored = character.choices[active.key] ?? [];
    const picks = clearPicks(character, active, isGone);
    // He can tap it when it is what shows already.
    if (picks.length === stored.length && picks.every((entry, i) => entry === stored[i])) return;
    change({ choices: { ...character.choices, [active.key]: picks } });
  };

  const openChoice = (key: string) => {
    setOpened({
      key,
      opener: document.activeElement,
      holeIndex: sheet.holes.findIndex((h) => h.choiceKey === key),
    });
  };

  const closeChoice = () => {
    setOpened(null);
    // The browser gives the focus back to the button that opened the picker, if it is still there.
    if (opened && !opened.opener?.isConnected) focusHole(sheet.holes, opened.holeIndex);
  };

  const openHole = (hole: Hole) => {
    if (hole.choiceKey) return openChoice(hole.choiceKey);
    const blank = ABILITY_NAMES.find(([a]) => sheet.abilities[a].score === null);
    const id = hole.id === 'abilities' && blank ? scoreFieldId(blank[0]) : `field-${hole.id}`;
    document.getElementById(id)?.focus();
  };

  return (
    <>
      <div class="sheet">
        <HeaderFields character={character} onChange={change} />
        <div class="columns">
          <div class="column">
            <AbilityPanel
              baseScores={character.baseScores}
              abilities={sheet.abilities}
              suggested={cls?.suggestedScores}
              onChange={(baseScores) => change({ baseScores })}
            />
            <NumbersPanel
              sheet={sheet}
              onHp={(currentHp) => change({ currentHp })}
              onRest={(kind) => change(rest(character, kind, library))}
            />
          </div>
          <div class="column">
            <HolesPanel holes={sheet.holes} choices={sheet.choices} onOpen={openHole} />
            {(otherChoices.some((a) => a.chosen.length > 0) || spellsChosen) && (
              <section class="panel" aria-labelledby="choices-title">
                <h2 id="choices-title">Choices made</h2>
                <ChoiceRows choices={otherChoices} onOpen={openChoice} />
                {spellsChosen && (
                  <button type="button" class="row to-spells" onClick={goToSpells}>
                    Spells: change them under Spells.
                  </button>
                )}
              </section>
            )}
          </div>
        </div>
        <SkillsPanel skills={sheet.skills} />
        <SpellsPanel
          sheet={sheet}
          counted={withSpells}
          untrainedArmor={armor !== undefined && !sheet.trained.armor.includes(armor.category)}
          onUse={use}
          onOpenChoice={openChoice}
        />
        <EquipmentPanel character={character} sheet={sheet} onChange={change} onOpenChoice={openChoice} />
        <FeatureList features={sheet.features} withSpells={withSpells} onUse={use} />
        {open && opened && (
          <ChoicePicker
            active={open}
            level={character.level}
            spells={sheet.spells}
            choices={sheet.choices}
            onChange={(chosen) =>
              change({ choices: { ...character.choices, [open.key]: editPicks(character, open, chosen) } })
            }
            onNone={() => pickNone(open)}
            onClose={closeChoice}
          />
        )}
      </div>
      <PrintSheet character={character} sheet={sheet} describeSpells={p.printSpellTexts ?? false} />
    </>
  );
}
