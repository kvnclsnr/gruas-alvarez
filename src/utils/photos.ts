import type { ImageMetadata } from 'astro';
import type { Photo, PhotoContent } from '../types/content';
import { photosFolder } from './contentSchemas';

/*
  EVERY PHOTO OF `src/assets/photos/`, IMPORTED AS ASTRO EXPECTS: IT READS EACH ONE'S SIZE AND MAKES ITS WEBP COPIES,
  AND SHIPS ONLY THE COPIES THE PAGE USES (NEVER THE ORIGINAL FILES)
*/
const photoFiles = import.meta.glob<ImageMetadata>('../assets/photos/**/*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
  import: 'default',
});

// A PHOTO OF THE CONTENT (ITS PATH INSIDE `src/assets/photos/` AND ITS DESCRIPTION) READY FOR `PhotoImage.astro` AND `getImage`
export const resolvePhoto = ({ image, alt }: PhotoContent): Photo => {
  const file = photoFiles[`../assets/photos/${image}`];
  
  if (!file) throw new Error(`No se encontró la foto «${photosFolder}/${image}».`);
  
  return { image: file, alt };
};
