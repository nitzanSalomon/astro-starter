// A small surface for building a picture from circles, rectangles, triangles and lines.
// Dragging on an empty place makes a shape, and dragging the outline of a shape moves it.
// Like a drawing (drawing-pad.ts), the shapes are shown as SVG and saved as a few numbers.
import type { Point } from './arrow-shape';

export type ShapeKind = 'circle' | 'rectangle' | 'triangle' | 'line';
/** `from` is where the drag started and `to` is where it ended. */
export type Shape = { kind: ShapeKind; from: Point; to: Point };

const SMALLEST = 6; // a shorter drag counts as a click
const FIRST_SIZE = 60; // a click makes a shape of this size
const GRAB = 6; // how far from an outline a press still catches it

function pathOf({ kind, from, to }: Shape): string {
  switch (kind) {
    case 'line':
      return `M${from.x} ${from.y}L${to.x} ${to.y}`;
    case 'rectangle':
      return `M${from.x} ${from.y}H${to.x}V${to.y}H${from.x}Z`;
    case 'triangle': // the tip is where the drag started, so dragging up turns it over
      return `M${(from.x + to.x) / 2} ${from.y}L${to.x} ${to.y}H${from.x}Z`;
    case 'circle': {
      const r = Math.abs(to.x - from.x) / 2;
      const y = (from.y + to.y) / 2;
      return `M${from.x} ${y}A${r} ${r} 0 1 1 ${to.x} ${y}A${r} ${r} 0 1 1 ${from.x} ${y}Z`;
    }
  }
}

/** Shows shapes inside an <svg>. */
export function showShapes(svg: SVGSVGElement, shapes: Shape[]) {
  svg.replaceChildren(
    ...shapes.map((shape, i) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathOf(shape));
      path.dataset.shape = String(i);
      return path;
    }),
  );
}

/** Lets the visitor build inside an <svg>. `shapes` always holds the current picture.
    Returns a function that undoes the last step. */
export function buildInside(svg: SVGSVGElement, shapes: Shape[], kindNow: () => ShapeKind, onChange: () => void) {
  const { width, height } = svg.viewBox.baseVal;
  const steps: Shape[][] = shapes.map((_, i) => shapes.slice(0, i)); // the picture before every step
  let drag: { start: Point; index: number; original: Shape | null } | null = null;

  const within = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  const round = (value: number) => Math.round(value * 10) / 10;

  /** From a position in the window to a position in the picture, never outside it. */
  const pointOf = (event: PointerEvent): Point => {
    const area = svg.getBoundingClientRect();
    return {
      x: round(within(((event.clientX - area.left) / area.width) * width, width)),
      y: round(within(((event.clientY - area.top) / area.height) * height, height)),
    };
  };

  /** The end of a circle: as wide as it is high, and still inside the frame. */
  const evenEnd = (from: Point, to: Point): Point => {
    const [right, down] = [to.x >= from.x ? 1 : -1, to.y >= from.y ? 1 : -1];
    const size = Math.min(
      Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)),
      right > 0 ? width - from.x : from.x,
      down > 0 ? height - from.y : from.y,
    );
    return { x: round(from.x + right * size), y: round(from.y + down * size) };
  };

  /** The shape whose outline is closest to the point, or -1. The newest wins. */
  const shapeAt = (point: Point) => {
    const paths = [...svg.querySelectorAll<SVGPathElement>('path')];
    for (let i = paths.length - 1; i >= 0; i--) {
      const length = paths[i].getTotalLength();
      for (let at = 0; at <= length; at += 4) {
        const { x, y } = paths[i].getPointAtLength(at);
        if (Math.hypot(x - point.x, y - point.y) <= GRAB) return i;
      }
    }
    return -1;
  };

  const remember = () => steps.push([...shapes]);

  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    svg.setPointerCapture(event.pointerId); // keep following the mouse outside the frame
    const start = pointOf(event);
    const caught = shapeAt(start);
    remember();
    if (caught >= 0) {
      drag = { start, index: caught, original: shapes[caught] };
    } else {
      shapes.push({ kind: kindNow(), from: start, to: start });
      drag = { start, index: shapes.length - 1, original: null };
    }
    onChange();
  });

  svg.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return;
    const point = pointOf(event);
    if (!drag) {
      svg.classList.toggle('can-move', shapeAt(point) >= 0);
      return;
    }
    const { start, index, original } = drag;
    if (original) {
      const { from, to } = original;
      const x = within(point.x - start.x + Math.min(from.x, to.x), width - Math.abs(to.x - from.x)) - Math.min(from.x, to.x);
      const y = within(point.y - start.y + Math.min(from.y, to.y), height - Math.abs(to.y - from.y)) - Math.min(from.y, to.y);
      const moved = (p: Point) => ({ x: round(p.x + x), y: round(p.y + y) });
      shapes[index] = { ...original, from: moved(from), to: moved(to) };
    } else {
      const { kind } = shapes[index];
      shapes[index] = { kind, from: start, to: kind === 'circle' ? evenEnd(start, point) : point };
    }
    onChange();
  });

  const end = () => {
    if (!drag) return;
    const { start, index, original } = drag;
    drag = null;
    const { kind, from, to } = shapes[index];
    if (original) {
      if (original.from.x === from.x && original.from.y === from.y) steps.pop(); // nothing moved
    } else if (Math.hypot(to.x - from.x, to.y - from.y) < SMALLEST) {
      const half = FIRST_SIZE / 2;
      const x = within(start.x, width - half) < half ? half : within(start.x, width - half);
      const y = within(start.y, height - half) < half ? half : within(start.y, height - half);
      const flat = kind === 'line' ? 0 : half;
      shapes[index] = { kind, from: { x: x - half, y: y - flat }, to: { x: x + half, y: y + flat } };
    }
    onChange();
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);

  return () => {
    const before = steps.pop();
    if (before) shapes.splice(0, shapes.length, ...before);
    onChange();
  };
}
