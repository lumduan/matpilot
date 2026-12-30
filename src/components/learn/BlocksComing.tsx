/**
 * Three blocks that come one under another, over "Loading the blocks…" (ADR 0056): on a slow line a
 * child waited for them in front of an empty box. Drawn in the blocks' own colours; still when the
 * device asks for less motion.
 */
export function BlocksComing() {
  // A block's outline: the notch it hangs from at its top, the bump the next one hangs on.
  const block = (width: number) =>
    `M4 0h10l4 5h12l4-5h${width - 38}a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4h-${width - 38}l-4 5h-12l-4-5h-10a4 4 0 0 1-4-4v-20a4 4 0 0 1 4-4z`;
  return (
    <svg
      className="blocks-coming"
      viewBox="0 0 150 104"
      width={150}
      height={104}
      aria-hidden="true"
    >
      <g style={{ color: '#b45309' }}>
        <path d="M4 8q30-14 60 0h52a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4h-82l-4 5h-12l-4-5h-10a4 4 0 0 1-4-4v-18a4 4 0 0 1 4-4z" />
      </g>
      <g transform="translate(0 35)" style={{ color: '#a21caf' }}>
        <path d={block(140)} />
      </g>
      <g transform="translate(0 64)" style={{ color: '#a21caf' }}>
        <path d={block(110)} />
      </g>
    </svg>
  );
}
