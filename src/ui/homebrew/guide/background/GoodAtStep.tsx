import { useState } from 'preact/hooks';
import { offersToShow } from '../../../../homebrew/guide/background/offers';
import { SKILL_OFFERS } from '../../../../homebrew/guide/background/skills';
import type { StoryTag } from '../../../../homebrew/guide/background/story';
import { TOOL_OFFERS, toolCalled } from '../../../../homebrew/guide/background/tools';
import type { Background } from '../../../../rules/types';
import { editHref } from '../../../useRoute';
import { inOrder, NamesField } from '../../fields';
import { PickCards } from '../PickCards';
import { useHold } from '../useHold';

const OWN_ID = 'own-tool';
const SKILL_IDS = SKILL_OFFERS.map((o) => o.id);
/** An included tool by its id, and one of his own by its name. */
const pickedAs = (tool: string): string => toolCalled(tool)?.id ?? tool;

export function GoodAtStep(p: { background: Background; tags: StoryTag[]; onChange(change: Partial<Background>): void }) {
  const { background: b, tags } = p;
  return (
    <>
      <PickCards
        question="Pick 2 skills"
        note="They will be better at these than most people are."
        offers={offersToShow(SKILL_OFFERS, tags)}
        moreName="More skills"
        picked={b.skills}
        most={2}
        full="That is 2 skills. Take one off to swap it."
        onChange={(skills) => p.onChange({ skills: inOrder(SKILL_IDS, skills) })}
      />
      <Tool {...p} />
    </>
  );
}

function Tool({ background: b, tags, onChange }: { background: Background; tags: StoryTag[]; onChange(change: Partial<Background>): void }) {
  const { tools } = b;
  // Those from the cards. The rest are in his own box, where an included name he types stays too.
  const [fromCards, setFromCards] = useState(() => tools.filter((t) => toolCalled(t)));
  const hold = useHold(tools.join());
  const own = tools.filter((t) => !fromCards.includes(t));
  const chosen = b.choices.filter((c) => c.kind === 'tool');
  if (chosen.length > 0) {
    return (
      <section class="guide-ideas" aria-labelledby="tool-title">
        <h3 id="tool-title">Pick a tool they used</h3>
        <p>
          Each player picks that on the sheet: {chosen.map((c) => c.label.trim() || 'a tool').join(', ')}.
          {tools.length > 0 && ` They know this too: ${tools.join(', ')}.`} You can change it in{' '}
          <a href={editHref(b.id)}>the whole form</a>.
        </p>
      </section>
    );
  }
  const pick = (picked: string[]) => {
    const next = [
      ...tools.filter((t) => picked.includes(pickedAs(t))),
      ...picked.filter((id) => !tools.some((t) => pickedAs(t) === id)).map((id) => TOOL_OFFERS.find((o) => o.id === id)!.name),
    ];
    setFromCards(next.filter((t) => !own.includes(t)));
    onChange({ tools: next });
  };
  return (
    <div class="own-tool">
      <PickCards
        question="Pick a tool they used"
        note="For making things, mending things, and getting out of trouble."
        offers={offersToShow(TOOL_OFFERS, tags)}
        moreName="More tools"
        picked={[...new Set(tools.map(pickedAs))]}
        most={1}
        full={tools.length > 1 ? `They have ${tools.length} tools already. Take one off to swap it.` : "That is their tool. Take it off to swap it."}
        onChange={pick}
      />
      {(fromCards.length === 0 || own.length > 0) && (
        <div id={OWN_ID}>
          <NamesField
            label="Or write in a tool of your own"
            note="Such as a dragon’s toothbrush."
            names={own}
            onChange={(names) => {
              hold(OWN_ID);
              onChange({ tools: [...fromCards, ...names] });
            }}
          />
        </div>
      )}
    </div>
  );
}
