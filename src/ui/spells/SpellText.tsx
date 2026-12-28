import type { ComponentChildren } from 'preact';
import type { Spell } from '../../rules/types';
import { Dialog } from '../Dialog';
import { kindOfSpell } from './words';

/** A spell in full, without its name. */
export function SpellText({ spell }: { spell: Spell }) {
  return (
    <div class="spell-text">
      <p class="spell-kind">{kindOfSpell(spell)}</p>
      <dl class="spell-facts">
        <Fact label="Casting time" text={spell.ritual ? `${spell.time} or Ritual` : spell.time} />
        <Fact label="Range" text={spell.range} />
        <Fact label="Components" text={spell.components} />
        <Fact label="Duration" text={spell.duration} />
      </dl>
      {blocksOf(spell.text).map((block, i) =>
        block.kind === 'table' ? <Table key={i} {...block} /> : <Line key={i} {...block} />,
      )}
    </div>
  );
}

/** A box to read a spell in. */
export function SpellDialog(p: { spell: Spell; onClose(): void; children?: ComponentChildren }) {
  return (
    <Dialog
      title={p.spell.name}
      onClose={p.onClose}
      buttons={(close) => (
        <button type="button" class="primary" onClick={close}>
          Close
        </button>
      )}
    >
      <SpellText spell={p.spell} />
      {p.children}
    </Dialog>
  );
}

const Fact = (p: { label: string; text: string }) => (
  <div>
    <dt>{p.label}</dt>
    <dd>{p.text}</dd>
  </div>
);

type Block =
  | { kind: 'paragraph' | 'heading' | 'bullet' | 'stat'; text: string }
  | { kind: 'table'; caption?: string; rows: string[][] };

/** A line of capitalised words with nothing after them, such as "Prismatic Rays". */
const HEADING = /^\p{Lu}[\p{L}’'-]*(?: \p{Lu}[\p{L}’'-]*)*$/u;
/** The same at the start of a paragraph, such as "Using a Higher-Level Spell Slot." */
const LEAD_IN = /^(\p{Lu}[\p{L}’'-]*(?: (?:\p{Lu}[\p{L}’'-]*|an?|and|in|into|of|or|the|to|with))*\.) (.+)$/u;

/** Where the entries of a creature's stat block start, and what they are. They go on to its next heading. */
const STATS_START = /^AC \d/;
const STAT = /^(AC|HP|Speed|Immunities|Resistances|Vulnerabilities|Senses|Languages|CR|Skills|Gear) (.+)$/;

const last = <T,>(items: T[]): T | undefined => items[items.length - 1];

/** The text is one paragraph to a line, and one table row to a line. */
function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let inStats = false;
  for (const line of text.split('\n')) {
    const cells = line.split(' | ');
    const before = last(blocks);
    if (cells.length > 1) {
      // Headings come first, and again where a second table follows straight on.
      if (before?.kind === 'table' && last(before.rows[0]!) !== last(cells)) {
        before.rows.push(cells);
        continue;
      }
      if (before?.kind === 'heading') blocks.pop();
      blocks.push({ kind: 'table', rows: [cells], ...(before?.kind === 'heading' && { caption: before.text }) });
    } else if (line.startsWith('•')) {
      blocks.push({ kind: 'bullet', text: line });
    } else {
      const heading = HEADING.test(line);
      inStats = !heading && (inStats || STATS_START.test(line));
      blocks.push({ kind: heading ? 'heading' : inStats && STAT.test(line) ? 'stat' : 'paragraph', text: line });
    }
  }
  return blocks;
}

function Line({ kind, text }: Extract<Block, { text: string }>) {
  if (kind === 'heading') return <p class="spell-heading">{text}</p>;
  if (kind === 'bullet') return <p class="spell-bullet">{text}</p>;
  const [, lead, rest] = (kind === 'stat' ? STAT : LEAD_IN).exec(text) ?? [];
  return <p>{lead ? <><strong>{lead}</strong> {rest}</> : text}</p>;
}

/** As long as "01–100". */
const SHORT = 6;

function Table({ caption, rows: [headings, ...rows] }: Extract<Block, { kind: 'table' }>) {
  return (
    <div class="spell-table">
      <table>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {headings!.map((cell, i) => (
              <th key={i} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r}>
              {cells.map((cell, i) => (
                <td key={i} class={cell.length <= SHORT ? 'short' : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
