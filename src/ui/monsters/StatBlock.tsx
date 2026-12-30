// A monster as the rules lay one out, on the screen and on paper.

import type { Labelled, StatBlock, StatPart } from '../../monsters/page';

/** First, so that nobody runs the monster without it. */
export const Secret = ({ secret }: { secret: Labelled[] }) => (
  <section class="secret" aria-label="The secret">
    {secret.length === 0 ? (
      <p>No secrets. How dull. How honest.</p>
    ) : (
      <>
        <h3>The secret</h3>
        <dl>
          {secret.map(({ label, text }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </>
    )}
  </section>
);

/** What it looks like, and its numbers. */
export function BlockTop({ block }: { block: StatBlock }) {
  const { look, armorClass, initiative, hitPoints, speed, scores, facts } = block;
  const line = ({ label, text }: Labelled) => (
    <p key={label}>
      <strong>{label}</strong> {text}
    </p>
  );
  return (
    <div class="block-top">
      {look && <p class="look">{look}</p>}
      <div class="block-numbers">
        {line({ label: 'AC', text: armorClass })}
        {line({ label: 'Initiative', text: initiative })}
        {line({ label: 'HP', text: hitPoints })}
        {line({ label: 'Speed', text: speed })}
      </div>
      <div class="scores">
        <Scores scores={scores.slice(0, 3)} />
        <Scores scores={scores.slice(3)} />
      </div>
      <div class="block-facts">{facts.map(line)}</div>
    </div>
  );
}

const Scores = ({ scores }: Pick<StatBlock, 'scores'>) => (
  <table>
    <thead>
      <tr>
        <td colSpan={2} />
        <th scope="col">Mod</th>
        <th scope="col">Save</th>
      </tr>
    </thead>
    <tbody>
      {scores.map(({ name, score, modifier, save }) => (
        <tr key={name}>
          <th scope="row">{name}</th>
          <td>{score}</td>
          <td>{modifier}</td>
          <td>{save}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

export const BlockPart = ({ part: { name, rule, text } }: { part: StatPart }) => (
  <p class="block-part">
    <strong>{name}.</strong>
    {rule.map(({ label, text: words }) => (
      <span key={label}>
        {' '}
        <em>{label}:</em> {words}
      </span>
    ))}
    {text && ` ${text}`}
  </p>
);

/** What it has and does. */
export const BlockParts = ({ block }: { block: StatBlock }) => (
  <>
    {block.sections.map(({ title, parts }) => (
      <section key={title} class="block-section">
        <h3>{title}</h3>
        {parts.map((part) => (
          <BlockPart key={part.id} part={part} />
        ))}
      </section>
    ))}
  </>
);
