// The hints on the homebrew forms, the switch that turns them off, and the examples they open.

import { useState } from 'preact/hooks';
import { hintOf, type Example, type HintId } from '../../homebrew/hints';
import { Dialog } from '../Dialog';
import { foldLong } from '../foldLong';
import { useHints } from '../hintsSetting';
import { inShort, writeOut } from './exampleText';

/** More than this makes a hint too long to be read. */
const NAMED = 2;

export function HintsSwitch() {
  const [on, setOn] = useHints();
  return (
    <button type="button" class="hints-switch" aria-pressed={on} onClick={() => setOn(!on)}>
      Hints: {on ? 'on' : 'off'}
    </button>
  );
}

/** What a part of a form is for, while hints are on. `of` is what that part is called. */
export function Hint({ id, of }: { id: HintId; of: string }) {
  const [on] = useHints();
  if (!on) return null;
  const { text, examples } = hintOf(id);
  return (
    <div class="note form-hint">
      <span>{text}</span>
      {examples.length > 0 && (
        <>
          {' '}
          <em>{examples.slice(0, NAMED).map(inShort).join(' ')}</em> <SeeExamples of={of} groups={[{ examples }]} />
        </>
      )}
    </div>
  );
}

interface Group {
  /** Only needed where there is more than one group. */
  title?: string;
  examples: Example[];
}

/** Opens the examples in full, to read. */
export function SeeExamples({ of, groups }: { of: string; groups: Group[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="see-examples" onClick={() => setOpen(true)}>
        See examples<span class="visually-hidden">: {of}</span>
      </button>
      {open && (
        <Dialog
          title={`Examples: ${of}`}
          onClose={() => setOpen(false)}
          buttons={(close) => (
            <button type="button" class="primary" onClick={close}>
              Close
            </button>
          )}
        >
          <Examples groups={groups} />
        </Dialog>
      )}
    </>
  );
}

function Examples({ groups }: { groups: Group[] }) {
  const written = groups.flatMap(({ title, examples }) => examples.map((e) => ({ title, ...writeOut(e) })));
  // All of them at once, as how much there is to read decides what is folded.
  const folded = foldLong(written.map(({ name, text }, i) => ({ id: String(i), name, text })));
  return (
    <>
      {groups.map(({ title }) => {
        const Heading = title === undefined ? 'h3' : 'h4';
        return (
          <section class="examples" key={title}>
            {title && <h3>{title}</h3>}
            {folded.filter((_, i) => written[i]!.title === title).map(({ option, rest }) => (
              <div class="example" key={option.id}>
                <Heading>{option.name}</Heading>
                <p class="note">{written[Number(option.id)]!.about}</p>
                <p class="example-text">{option.text}</p>
                {rest && (
                  <details>
                    <summary>
                      Read more<span class="visually-hidden">: {option.name}</span>
                    </summary>
                    <p class="example-text">{rest}</p>
                  </details>
                )}
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
