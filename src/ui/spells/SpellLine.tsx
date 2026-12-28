import type { ComponentChildren } from 'preact';
import type { Spell } from '../../rules/types';

/** A spell in a list: its name, and what he needs to know to pick or cast it. */
export function SpellLine(p: { spell: Spell; level?: boolean; always?: boolean; children?: ComponentChildren }) {
  const { spell } = p;
  // Some casting times go on to say when, after a comma. That is in the spell itself.
  const time = spell.time.split(',')[0]!;
  const facts = [...(p.level ? [spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`] : []), time, spell.range];
  const marks = [
    ...(spell.concentration ? ['Concentration'] : []),
    ...(spell.ritual ? ['Ritual'] : []),
    ...(p.always ? [spell.level === 0 ? 'Always' : 'Always prepared'] : []),
  ];
  return (
    <span class="spell-line">
      <span class="spell-name">{spell.name}</span>{' '}
      <small>
        {facts.join(' · ')}
        {marks.map((m) => (
          <span key={m}>
            {' '}
            <span class="mark">{m}</span>
          </span>
        ))}
      </small>
      {p.children}
    </span>
  );
}
