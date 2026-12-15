import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';

/*
  SHAPES OF THE PAGE CONTENT, TAKEN FROM THE SCHEMAS OF `content.config.ts` (THE `.md` FILES OF `src/data/`),
  SO THE COMPONENTS THAT RENDER AN ITEM AND THE FILES THAT HOLD IT CAN NEVER DISAGREE
*/

export type { RichTextSegment } from '../utils/contentSchemas';

// A PHOTO AS THE CONTENT WRITES IT: ITS PATH INSIDE `src/assets/photos/` AND A DESCRIPTION OF WHAT IT REALLY SHOWS
export type PhotoContent = CollectionEntry<'hero'>['data']['photo'];

/*
  THE SAME PHOTO READY TO SHOW (`utils/photos.ts`): ASTRO KNOWS ITS PIXEL SIZE AND MAKES ITS SMALLER WEBP COPIES
*/
export interface Photo {
  image: ImageMetadata;
  alt: string;
}

// A LINK TO A SECTION OF THE PAGE, SHOWN IN THE HEADER, THE MOBILE MENU AND THE FOOTER
export type NavigationLink = CollectionEntry<'navigation'>['data']['links'][number];

export type Service = CollectionEntry<'services'>['data']['items'][number];

// SOMETHING WE TRANSPORT. WITHOUT A PHOTO IT SHOWS A QUIET "FOTO PRÓXIMAMENTE" SPACE
export type CargoCategory = CollectionEntry<'cargo'>['data']['categories'][number];

export type ProcessStep = CollectionEntry<'process'>['data']['steps'][number];

export type Question = CollectionEntry<'questions'>['data']['items'][number];

export type PaymentMethod = CollectionEntry<'payments'>['data']['methods'][number];
