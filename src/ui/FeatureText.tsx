import type { Option } from '../rules/types';

/** Rules text, with each of its lines as a paragraph. A name goes in front of the first. */
export function FeatureText({ name, text }: { name?: string; text: string }) {
  return (
    <div class="feature-text">
      {text.split('\n').map((paragraph, i) => (
        <p key={i}>
          {name && i === 0 && <><strong>{name}.</strong> </>}
          {paragraph}
        </p>
      ))}
    </div>
  );
}

/** What the chosen options of a feature say. */
export const PickTexts = ({ picks }: { picks: Option[] }) => (
  <>
    {picks.map((o, i) => (
      <FeatureText key={i} name={o.name} text={o.text ?? ''} />
    ))}
  </>
);
