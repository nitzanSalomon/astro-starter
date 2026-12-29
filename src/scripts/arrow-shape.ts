// The shape of a hand-drawn arrow between two points.
// It bends like the arrows from Figma, and its line gets slightly thicker,
// thinner and crooked along the way. All numbers are Figma pixels.
export type Point = { x: number; y: number };
export type Direction = 'up' | 'down' | 'left' | 'right';

const BEND = 32; // radius of the rounded corners
const STEP = 6; // distance between the points we calculate along the line

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** The corner points: a straight line, or a line with two bends. */
function corners(from: Point, to: Point): Point[] {
  const width = Math.abs(to.x - from.x);
  const height = Math.abs(to.y - from.y);
  if (Math.min(width, height) < 40) return [from, to];
  if (height > width * 0.5) {
    const middle = (from.y + to.y) / 2;
    return [from, { x: from.x, y: middle }, { x: to.x, y: middle }, to];
  }
  const middle = (from.x + to.x) / 2;
  return [from, { x: middle, y: from.y }, { x: middle, y: to.y }, to];
}

/** The direction the arrow points in when it arrives. */
export function directionOf(from: Point, to: Point): Direction {
  const points = corners(from, to);
  const last = points[points.length - 2];
  const x = to.x - last.x;
  const y = to.y - last.y;
  if (Math.abs(y) >= Math.abs(x)) return y >= 0 ? 'down' : 'up';
  return x >= 0 ? 'right' : 'left';
}

/** Many points along the line, with the corners rounded. */
function centerLine(from: Point, to: Point): Point[] {
  const points = corners(from, to);
  const line: Point[] = [from];
  const towards = (a: Point, b: Point, length: number): Point => {
    const t = length / (distance(a, b) || 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  const straightTo = (end: Point) => {
    const start = line[line.length - 1];
    const steps = Math.max(1, Math.round(distance(start, end) / STEP));
    for (let i = 1; i <= steps; i++) line.push(towards(start, end, (distance(start, end) * i) / steps));
  };

  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const radius = Math.min(BEND, distance(before, corner) / 2, distance(corner, after) / 2);
    const start = towards(corner, before, radius);
    const end = towards(corner, after, radius);
    straightTo(start);
    for (let t = 0.125; t <= 1; t += 0.125) {
      line.push({
        x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * corner.x + t ** 2 * end.x,
        y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * corner.y + t ** 2 * end.y,
      });
    }
  }
  straightTo(to);
  return line;
}

const pathOf = (points: Point[]) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z`;

/** SVG paths of the line and the two strokes of the arrowhead.
    `seed` is a random number that gives each arrow its own small mistakes. */
export function arrowPaths(from: Point, to: Point, seed: number): string[] {
  const line = centerLine(from, to);
  const left: Point[] = [];
  const right: Point[] = [];
  let length = 0;

  line.forEach((point, i) => {
    const before = line[Math.max(0, i - 1)];
    const after = line[Math.min(line.length - 1, i + 1)];
    length += distance(before, point);
    const size = distance(before, after) || 1;
    // The direction at a right angle to the line
    const across = { x: -(after.y - before.y) / size, y: (after.x - before.x) / size };
    const fromEnds = Math.min(1, Math.min(i, line.length - 1 - i) / 8);
    const wobble = fromEnds * (1.3 * Math.sin(length / 70 + seed) + 0.6 * Math.sin(length / 23 + seed * 2));
    const half = 1.9 + 0.5 * Math.sin(length / 55 + seed * 3);
    left.push({ x: point.x + across.x * (wobble + half), y: point.y + across.y * (wobble + half) });
    right.push({ x: point.x + across.x * (wobble - half), y: point.y + across.y * (wobble - half) });
  });

  // The arrowhead: two strokes that start thin and thicken towards the tip
  const back = line[Math.max(0, line.length - 4)];
  const angle = Math.atan2(to.y - back.y, to.x - back.x);
  const stroke = (side: 1 | -1) => {
    const at = (along: number, across: number): Point => ({
      x: to.x + Math.cos(angle) * along - Math.sin(angle) * across * side,
      y: to.y + Math.sin(angle) * along + Math.cos(angle) * across * side,
    });
    const reach = 15 + 2 * Math.sin(seed * 5 + side);
    return pathOf([at(3, 0), at(-5, 6.5), at(-13, 11.5), at(-20, reach), at(-21.5, reach - 1.5), at(-15, 9), at(-9, 4), at(-5, -1)]);
  };

  return [pathOf([...left, ...right.reverse()]), stroke(1), stroke(-1)];
}
