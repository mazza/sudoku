/** Pip centers in a 0–100 square. 1–6 follow a six-sided die; 7–9 extend it. */
const LAYOUTS: Record<number, { r: number; dots: readonly (readonly [number, number])[] }> = {
  1: { r: 14, dots: [[50, 50]] },
  2: {
    r: 11,
    dots: [
      [28, 28],
      [72, 72],
    ],
  },
  3: {
    r: 11,
    dots: [
      [28, 28],
      [50, 50],
      [72, 72],
    ],
  },
  4: {
    r: 11,
    dots: [
      [28, 28],
      [72, 28],
      [28, 72],
      [72, 72],
    ],
  },
  5: {
    r: 11,
    dots: [
      [28, 28],
      [72, 28],
      [50, 50],
      [28, 72],
      [72, 72],
    ],
  },
  6: {
    r: 10,
    dots: [
      [30, 22],
      [70, 22],
      [30, 50],
      [70, 50],
      [30, 78],
      [70, 78],
    ],
  },
  // Triangular lattice: two dots on each side, three down the middle.
  7: {
    r: 8.5,
    dots: [
      [24, 34],
      [24, 66],
      [50, 18],
      [50, 50],
      [50, 82],
      [76, 34],
      [76, 66],
    ],
  },
  // Two columns of four, on a square grid — the 6 extended by one row.
  8: {
    r: 7.2,
    dots: [
      [34, 14],
      [66, 14],
      [34, 38],
      [66, 38],
      [34, 62],
      [66, 62],
      [34, 86],
      [66, 86],
    ],
  },
  9: {
    r: 8.2,
    dots: [
      [22, 22],
      [50, 22],
      [78, 22],
      [22, 50],
      [50, 50],
      [78, 50],
      [22, 78],
      [50, 78],
      [78, 78],
    ],
  },
};

export function PipFace({ n }: { n: number }) {
  const layout = LAYOUTS[n] ?? LAYOUTS[1]!;
  return (
    <svg className="pips" viewBox="0 0 100 100" aria-hidden="true">
      {layout.dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={layout.r} />
      ))}
    </svg>
  );
}
