// The hand-drawn arrows from src/assets/media/arrows/, as SVG components.
// They go into the page as real SVG shapes, not as <img>, so that the drawn
// line itself can be clicked and not the whole rectangle around it.
import type { ImageMetadata } from 'astro';
import type { SvgComponent } from 'astro/types';

const drawings = Object.values(
  import.meta.glob<{ default: SvgComponent & ImageMetadata }>('../assets/media/arrows/*.svg', { eager: true }),
).map((file) => file.default);

/** The drawing that belongs to an `arrow.image` from a content file. */
export const drawingOf = (image: ImageMetadata) => drawings.find((drawing) => drawing.src === image.src)!;
