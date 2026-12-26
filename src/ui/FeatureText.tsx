/** Rules text, with each of its lines as a paragraph. */
export function FeatureText({ text }: { text: string }) {
  return (
    <div class="feature-text">
      {text.split('\n').map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </div>
  );
}
