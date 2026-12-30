import { useState } from 'preact/hooks';
import { withOften } from '../../../monsters/guide/parts';
import type { DamageType, Part } from '../../../monsters/model';
import { HowOften, KindOfHurt, QuestionsDialog } from './QuestionsDialog';

/** What kind of hurt, and how often: for an idea before it is added, and for something that it does already. */
export function AttackDialog(p: {
  part: Part;
  /** What the idea that it came from has, if there is one. */
  usual?: Part;
  isNew: boolean;
  /** Opens the form at it. */
  onOpenForm?(): void;
  onDone(part: Part): void;
  onClose(): void;
}) {
  const [part, setPart] = useState(p.part);
  /** With an idea, nothing is picked until he picks it. */
  const [picked, setPicked] = useState(p.isNew ? undefined : p.part.attack?.damageType);
  const [at, setAt] = useState(0);
  const { attack } = part;
  const questions = [...(attack ? ['What kind of hurt?'] : []), 'How often can it do that?'];
  const pick = (damageType: DamageType) => {
    setPicked(damageType);
    setPart({ ...part, attack: { ...attack!, damageType } });
    setAt(1);
  };
  return (
    <QuestionsDialog
      title={part.name.trim() || 'Not named yet'}
      questions={questions}
      at={at}
      onAt={setAt}
      done={p.isNew ? 'Add it' : 'Done'}
      onDone={() => p.onDone(part)}
      onClose={p.onClose}
    >
      {attack && at === 0 ? (
        <KindOfHurt value={picked} usual={p.usual?.attack?.damageType} onPick={pick} />
      ) : (
        <HowOften value={part.often} good={p.usual && (p.usual.often ?? 'always')} onChange={(often) => setPart(withOften(part, often))} />
      )}
      {p.onOpenForm && (
        <p>
          <button type="button" onClick={p.onOpenForm}>
            Change its name and words
          </button>
        </p>
      )}
    </QuestionsDialog>
  );
}
