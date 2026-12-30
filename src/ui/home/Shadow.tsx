/** Its shapes, from the back to the front. Every one has its tone, a class in the stylesheet, and its outline. */
export type Figure = [tone: string, outline: string][];

/** Stands in for a picture. */
export function Shadow({ figure }: { figure: Figure }) {
  return (
    <svg class="shadow" viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {figure.map(([tone, outline], i) => (
        <path key={i} class={tone} d={outline} />
      ))}
    </svg>
  );
}
