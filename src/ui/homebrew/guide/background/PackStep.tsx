import { useId, useState } from 'preact/hooks';
import { packTextOf, partOf, withPackText } from '../../../../homebrew/backgroundParts';
import { offersToShow } from '../../../../homebrew/guide/background/offers';
import {
  goodForTool, goodWith, GOODS, moneyLeft, packOf, packText, PURSE, type Good, type Pack,
} from '../../../../homebrew/guide/background/shop';
import type { StoryTag } from '../../../../homebrew/guide/background/story';
import { toolCalled } from '../../../../homebrew/guide/background/tools';
import type { Background } from '../../../../rules/types';
import { TextField, useFocusNext } from '../../fields';
import { AskFirst } from '../AskFirst';
import { Had } from '../Had';
import { TapCards } from '../PickCards';
import { useHold } from '../useHold';

const EMPTY: Pack = { bought: [], keepsake: '' };

/** null while the equipment is in his own words. */
const packIn = (b: Background): Pack | null => (packTextOf(b).trim() ? packOf(packTextOf(b)) : EMPTY);

/** Blank while there is nothing in it, as the choice beside it is the 50 GP. */
function written({ bought, keepsake }: Pack): string {
  const pack = { bought, keepsake: keepsake.trim() };
  return pack.bought.length === 0 && !pack.keepsake ? '' : packText(pack);
}

const inGold = (n: number): string => `${n} GP`;

/** For the bar at the bottom. undefined while the shop is shut. */
export function goldLeft(b: Background): string | undefined {
  const pack = packIn(b);
  return pack ? `${inGold(moneyLeft(pack))} left` : undefined;
}

export function PackStep(p: { background: Background; tags: StoryTag[]; onChange(background: Background): void }) {
  const { background: b } = p;
  // He may write words that the shop would know, or none, so it doesn't open until he says so.
  const [inWords, setInWords] = useState(() => packIn(b) === null);
  const setText = (text: string) => p.onChange(withPackText(b, text));
  if (inWords) {
    return (
      <OwnWords
        text={packTextOf(b)}
        onChange={setText}
        onShop={() => {
          if (packTextOf(b)) setText('');
          setInWords(false);
        }}
      />
    );
  }
  return <Shop background={b} tags={p.tags} onChange={setText} />;
}

function OwnWords({ text, onChange, onShop }: { text: string; onChange(text: string): void; onShop(): void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <TextField
        label="What they packed"
        long
        note="These are your own words, so the shop leaves them alone."
        value={text}
        onChange={onChange}
      />
      <button type="button" onClick={() => (text.trim() ? setAsking(true) : onShop())}>
        Use the shop instead
      </button>
      {asking && (
        <AskFirst
          title="Use the shop instead?"
          words={`The shop starts with an empty pack and ${PURSE} gold pieces. What you wrote here will be gone.`}
          yes="Use the shop"
          onYes={onShop}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function Shop({ background: b, tags, onChange }: { background: Background; tags: StoryTag[]; onChange(text: string): void }) {
  const start = useId();
  // Read once. A keepsake called "Rope" stays the keepsake for as long as he is here.
  const [pack, setPack] = useState(() => packIn(b) ?? EMPTY);
  const focusNext = useFocusNext();
  const hold = useHold(pack.bought);
  const left = moneyLeft(pack);
  const change = (patch: Partial<Pack>) => {
    const next = { ...pack, ...patch };
    setPack(next);
    onChange(written(next));
  };
  const buyOrReturn = (id: string) =>
    change({ bought: pack.bought.includes(id) ? pack.bought.filter((other) => other !== id) : [...pack.bought, id] });
  const putBackId = (id: string) => `${start}-off-${id}`;
  const putBack = (id: string) => {
    const next = pack.bought[pack.bought.indexOf(id) + 1] ?? pack.bought.find((other) => other !== id);
    focusNext(next ? putBackId(next) : `${start}-card-${fitting[0]!.id}`);
    buyOrReturn(id);
  };

  /** The other choices of equipment. Before there are any, the first tap puts the usual one there. */
  const sets = partOf(b, 'equipment')?.options ?? [];
  const beside = sets.length > 0 ? sets.slice(1).map((o) => o.text) : [inGold(PURSE)];

  // Their own tools first.
  const tools = [...new Set(b.tools.flatMap((t) => toolCalled(t)?.id ?? []))].flatMap((id) => goodForTool(id) ?? []);
  const priced = (g: Good) => ({ ...g, badge: inGold(g.price) });
  const shown = offersToShow(GOODS, tags);
  const fitting = [...tools, ...shown.fitting].map(priced);
  return (
    <>
      <p>You have {PURSE} gold pieces (GP) to spend. What you don’t spend, you keep.</p>
      {pack.bought.length > 0 && (
        <section class="panel" aria-labelledby={`${start}-pack`}>
          <h3 id={`${start}-pack`}>In the pack</h3>
          <ul class="have">
            {pack.bought.map((id) => {
              const { name, price } = goodWith(id)!;
              return <Had key={id} name={name} note={inGold(price)} verb="Put back" takeOffId={putBackId(id)} onTakeOff={() => putBack(id)} />;
            })}
          </ul>
        </section>
      )}
      <section class="guide-ideas" aria-labelledby={`${start}-title`}>
        <h3 id={`${start}-title`}>The shop</h3>
        <p class="note">Tap something to buy it. Tap it again to put it back.</p>
        <TapCards
          start={start}
          offers={{ fitting, others: shown.others.map(priced) }}
          moreName="More things"
          picked={pack.bought}
          barred={({ price }) => (price > left ? `That costs ${inGold(price)}, and you have ${left === 0 ? 'nothing' : inGold(left)} left.` : undefined)}
          onToggle={({ id }, card) => {
            hold(card);
            buyOrReturn(id);
          }}
        />
      </section>
      <TextField
        label="One thing that only they would have"
        note="It costs nothing. Such as a dragon’s milk tooth."
        value={pack.keepsake}
        onChange={(keepsake) => change({ keepsake })}
      />
      {beside.join() === inGold(PURSE) && (
        <p class="note">On the sheet, you choose between this pack and {inGold(PURSE)} to spend as you like.</p>
      )}
    </>
  );
}
