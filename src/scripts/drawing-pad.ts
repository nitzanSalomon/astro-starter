// A small surface to draw on with the mouse, a finger or a pen.
// A drawing is a list of lines, and each line is a list of points.
// It is shown as SVG, so it stays sharp and takes little space to save.
import type { Point } from './arrow-shape';

export type Drawing = Point[][];

const CLOSEST = 2; // a point closer than this to the last one isn't saved

/** The path of one line. It curves between the points, so the line isn't jagged. */
function pathOf(line: Point[]): string {
  const [first, ...rest] = line;
  if (!rest.length) return `M${first.x} ${first.y}h0`; // a dot
  const curves = rest.slice(0, -1).map((point, i) => {
    const next = rest[i + 1];
    return `Q${point.x} ${point.y} ${(point.x + next.x) / 2} ${(point.y + next.y) / 2}`;
  });
  const last = rest[rest.length - 1];
  return `M${first.x} ${first.y}${curves.join('')}L${last.x} ${last.y}`;
}

/** Shows a drawing inside an <svg>. */
export function showDrawing(svg: SVGSVGElement, drawing: Drawing) {
  svg.replaceChildren(
    ...drawing.map((line) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathOf(line));
      return path;
    }),
  );
}

/** Lets the visitor draw inside an <svg>. Adds the new lines to `drawing`. */
export function drawInside(svg: SVGSVGElement, drawing: Drawing, onChange: () => void) {
  const { width, height } = svg.viewBox.baseVal;
  let line: Point[] | null = null;

  /** From a position in the window to a position in the drawing, never outside it. */
  const pointOf = (event: PointerEvent): Point => {
    const area = svg.getBoundingClientRect();
    const within = (value: number, max: number) => Math.round(Math.min(Math.max(value, 0), max) * 10) / 10;
    return {
      x: within(((event.clientX - area.left) / area.width) * width, width),
      y: within(((event.clientY - area.top) / area.height) * height, height),
    };
  };

  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    svg.setPointerCapture(event.pointerId); // keep following the mouse outside the frame
    line = [pointOf(event)];
    drawing.push(line);
    onChange();
  });

  svg.addEventListener('pointermove', (event) => {
    if (!line || !event.isPrimary) return;
    const point = pointOf(event);
    const last = line[line.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < CLOSEST) return;
    line.push(point);
    onChange();
  });

  const end = () => (line = null);
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
}
