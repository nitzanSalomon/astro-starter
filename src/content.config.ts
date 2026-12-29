// CONTENT COLLECTIONS
// ------------------
// This file describes the *shape* of your content (a schema).
// Each collection is a folder of files in src/content/. Astro checks every
// file against its schema, so a missing title or a broken image path is
// caught at build time instead of showing up as a broken page.
//
// Rule of thumb: one collection per kind of content
// (chapters, objects, people, events…), and one layout per collection.

import { defineCollection, reference, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// An exhibition object (artwork, document, recording…).
const objects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/objects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      maker: z.string().optional(),
      year: z.string().optional(), // a string, so "c. 1920" or "1920–1925" work too
      image: image(),
      imageAlt: z.string(), // required: describe the image for people who can't see it
      credit: z.string().optional(),
    }),
});

// A chapter in the story the site tells. Chapters are read in `order`.
const chapters = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/chapters' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subtitle: z.string().optional(),
      order: z.number(),
      cover: image(),
      coverAlt: z.string(),
      // Links to entries in the `objects` collection, by file name (without .md)
      objects: z.array(reference('objects')).default([]),
      draft: z.boolean().default(false),
    }),
});

// A mark around the big question: a number like [41], an arrow, or a gray block.
// Marks are fixed: they stay in place in the window while the page scrolls.
// x and y are copied from Figma: the shape's left and top edge inside the frame.
const position = z.object({ x: z.number(), y: z.number() });
const mark = z.object({
  kind: z.enum(['ref', 'pointer', 'full', 'lower', 'side']), // full █, lower ▄, side ▌
  label: z.string().optional(), // the text of a 'ref'
  desktop: position.optional(), // in the 1512px frame; leave out to hide it on desktop
  mobile: position.optional(), // in the 402px frame; leave out to hide it on phones
  // Only for a 'pointer': clicking it shows and hides this text
  answer: z.object({ text: z.string(), desktop: position }).optional(),
});

// A question page. The Markdown body is the exhibition text (exhb-explanation).
const questions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/questions' }),
  schema: z.object({
    title: z.string(),
    question: z.array(z.string()).min(1), // one entry per line on desktop
    marks: z.array(mark).default([]),
    // The items the question refers to (book-explanation)
    items: z
      .array(
        z.object({
          number: z.number(),
          title: z.string(),
          details: z.array(z.string()).default([]),
          text: z.array(z.string()), // one entry per paragraph
        }),
      )
      .default([]),
  }),
});

// The parts below are shared by the discussion, book and map pages.
// All positions are copied from Figma, in pixels of the 1512px frame.
const box = position.extend({ width: z.number() });
const arrow = (image: SchemaContext['image']) => position.extend({ image: image() });
const responses = (image: SchemaContext['image']) =>
  z
    .array(
      z.object({
        text: z.string(), // **stars** make words bold
        icon: z.enum(['book', 'text']).optional(), // the drawings in src/assets/media/icons/
        // The text box. iconTop moves the icon up (-) or down from the top of the text
        position: box.extend({ iconTop: z.number().optional() }),
        arrow: arrow(image).optional(),
        // A picture that belongs to the response
        photo: z
          .object({
            image: image(),
            alt: z.string(), // describe the picture for people who can't see it
            position: box.extend({ height: z.number() }),
          })
          .optional(),
      }),
    )
    .default([]);

// A discussion page. The Markdown body is the exhibition text; a > quote is set large.
const discussions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/discussions' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(), // the big question. \n starts a new line on desktop
      question: z.string().optional(), // the questions that follow it
      // What visitors leave at the end of an arrow. text-or-shapes: they choose between a
      // text and a picture made of circles, rectangles, triangles and lines
      comments: z.enum(['text', 'drawing', 'text-or-shapes']).default('text'),
      // Where the parts stand. Leave out to get the places of adam.md
      composition: z
        .object({
          title: box
            .extend({ align: z.enum(['left', 'right']).default('right') })
            .default({ x: 1149, y: 20, width: 327, align: 'right' }),
          question: box.default({ x: 65, y: 33, width: 1018 }),
          text: box
            .extend({ align: z.enum(['left', 'center', 'right']).default('right') })
            .default({ x: 1148, y: 170, width: 313, align: 'left' }),
        })
        .prefault({}),
      responses: responses(image),
    }),
});

// A book page. The Markdown body is the exhibition text about the book.
const books = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/books' }),
  schema: ({ image }) => {
    // `crop` is the part of the photo that shows, from 0 to 1 of its full size
    const photo = z.object({
      image: image(),
      alt: z.string(), // describe the photo for people who can't see it
      position: box.extend({ height: z.number() }),
      crop: box.extend({ height: z.number() }),
    });
    return z.object({
      order: z.number(), // the item's number in the exhibition
      title: z.array(z.string()).min(1), // one entry per line on desktop
      cover: photo,
      photos: z.array(photo).default([]),
      composition: z.object({ title: box, text: box }),
      responses: responses(image),
    });
  },
});

// The items on the page with all the books. `book` links an item to its page.
const catalog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/catalog' }),
  schema: ({ image }) =>
    z.object({
      number: z.number(), // the item's number in the exhibition, also its place on the page
      name: z.string().optional(), // **stars** make words bold. Without a name, the number shows
      keywords: z.string().default(''), // more words the search finds, not shown on the page
      image: image(),
      alt: z.string(), // describe the picture for people who can't see it
      crop: box.extend({ height: z.number() }), // the part that shows, from 0 to 1
      book: reference('books').optional(), // a file name in src/content/books/, without .md
    }),
});

// A map of links, like the page with all the questions. It can have a title in the middle
// and drawn arrows.
const maps = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/maps' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      position: box.optional(), // without a position, only screen readers get the title
      drawing: arrow(image).optional(), // a drawing behind the links
      links: z.array(
        z.object({ text: z.string(), href: z.string(), position: box, arrow: arrow(image).optional() }),
      ),
    }),
});

export const collections = { chapters, objects, questions, discussions, books, catalog, maps };
