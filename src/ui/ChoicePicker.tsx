import { useId } from 'preact/hooks';
import { maxEach } from '../rules/choices';
import { MAX_SCORE, type ActiveChoice } from '../rules/derive';
import type { Option } from '../rules/types';
import { Dialog } from './Dialog';
import { copiesOf } from './format';
import { MakeYourOwn } from './MakeYourOwn';

interface PickProps {
  active: ActiveChoice;
  onChange(chosen: string[]): void;
}

export function ChoicePicker(p: PickProps & { onClose(): void }) {
  const { choice, count, chosen } = p.active;
  const left = count - chosen.length;
  const isBoost = choice.kind === 'abilityBoost';
  const Options = isBoost ? BoostOptions : count === 1 ? SingleOptions : SeveralOptions;
  return (
    <Dialog
      title={choice.label}
      onClose={p.onClose}
      buttons={(close) => (
        <button type="button" class="primary" onClick={close}>
          Done
        </button>
      )}
    >
      <p aria-live="polite">
        {isBoost ? `${count} ${count === 1 ? 'point' : 'points'} to share out.` : `Choose ${count}.`}{' '}
        {left > 0 ? `${left} left.` : count === 1 ? 'Done, but you can change it.' : 'All done. Take one back to swap it.'}
      </p>
      {/* Its options are the character's own skills, which may be too few as yet. */}
      {choice.kind === 'expertise' && choice.options.length < count && (
        <p>Choose your skills first. Expertise goes on skills you already have.</p>
      )}
      {choice.kind === 'subclass' && choice.options.length === 0 && <p>This class has no subclasses yet.</p>}
      <Options active={p.active} onChange={p.onChange} />
      {choice.kind === 'subclass' && <MakeYourOwn what="subclass" />}
    </Dialog>
  );
}

function OptionText({ option, blocked }: { option: Option; blocked: boolean }) {
  return (
    <span class="option-text">
      <span>{option.name}</span>
      {option.text && <small>{option.text}</small>}
      {blocked && <small>Already have this</small>}
    </span>
  );
}

function SingleOptions({ active, onChange }: PickProps) {
  const name = useId();
  return (
    <div class="options">
      <label class="option">
        <input type="radio" name={name} checked={active.chosen.length === 0} onChange={() => onChange([])} />
        <span class="option-text">Not chosen</span>
      </label>
      {active.choice.options.map((o) => {
        const blocked = active.unavailable.includes(o.id);
        return (
          <label class="option" key={o.id}>
            <input
              type="radio"
              name={name}
              checked={active.chosen.includes(o.id)}
              disabled={blocked}
              onChange={() => onChange([o.id])}
            />
            <OptionText option={o} blocked={blocked} />
          </label>
        );
      })}
    </div>
  );
}

function SeveralOptions({ active, onChange }: PickProps) {
  const { chosen, count } = active;
  return (
    <div class="options">
      {active.choice.options.map((o) => {
        const ticked = chosen.includes(o.id);
        const blocked = active.unavailable.includes(o.id);
        return (
          <label class="option" key={o.id}>
            <input
              type="checkbox"
              checked={ticked}
              disabled={blocked || (!ticked && chosen.length >= count)}
              onChange={() => onChange(ticked ? chosen.filter((id) => id !== o.id) : [...chosen, o.id])}
            />
            <OptionText option={o} blocked={blocked} />
          </label>
        );
      })}
    </div>
  );
}

/** Why raising a score would do nothing. It may be past what this choice can do, whose highest is then given too. */
const toppedText = (name: string, score: number, max = MAX_SCORE): string =>
  score > max
    ? `${name} is already ${score}, and this can only raise it to ${max}.`
    : `${name} is already ${score}, the highest this can raise it to.`;

function BoostOptions({ active, onChange }: PickProps) {
  const { choice, chosen, count } = active;
  const limit = maxEach(active);
  const noteId = useId();
  const takeOne = (id: string) => {
    const last = chosen.lastIndexOf(id);
    onChange(chosen.filter((_, i) => i !== last));
  };
  return (
    <>
      <p>No more than {limit} on any one ability.</p>
      <div class="options">
        {choice.options.map((o) => {
          const boost = copiesOf(o.id, chosen);
          const full = boost >= limit || chosen.length >= count;
          const topped = active.topped?.find((t) => t.ability === o.id);
          // Only a warning, and only while a point here is wasted or the next one would be.
          const note = topped && (topped.wasted || !full) ? toppedText(o.name, topped.score, choice.max) : undefined;
          const describedBy = note && `${noteId}-${o.id}`;
          return (
            <div class="option boost" key={o.id}>
              <span class="option-text">
                {o.name}
                {note && <small id={describedBy}>{note}</small>}
              </span>
              <button
                type="button"
                class="step"
                aria-label={`Take 1 from ${o.name}`}
                disabled={boost === 0}
                onClick={() => takeOne(o.id)}
              >
                −
              </button>
              <output class="boost-total">+{boost}</output>
              <button
                type="button"
                class="step"
                aria-label={`Add 1 to ${o.name}`}
                aria-describedby={describedBy}
                disabled={full}
                onClick={() => onChange([...chosen, o.id])}
              >
                +
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
