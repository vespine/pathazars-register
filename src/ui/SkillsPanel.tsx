import type { Sheet } from '../rules/derive';
import { Expert, Proficient } from './AbilityPanel';
import { signed } from './format';

export function SkillsPanel({ skills }: { skills: Sheet['skills'] }) {
  return (
    <section class="panel" aria-labelledby="skills-title">
      <h2 id="skills-title">Skills</h2>
      <ul class="skills">
        {skills.map((s) => (
          <li key={s.id} class={s.proficient ? 'has-proficiency' : undefined}>
            <span class="skill-bonus">{signed(s.bonus)}</span>
            <span>
              {s.name} <small>{s.ability.toUpperCase()}</small>
              {s.proficient && <Proficient />}
              {s.expert && <Expert />}
            </span>
          </li>
        ))}
      </ul>
      {skills.some((s) => s.expert) && (
        <p class="note">
          <span aria-hidden="true">★</span> means Expertise.
        </p>
      )}
    </section>
  );
}
