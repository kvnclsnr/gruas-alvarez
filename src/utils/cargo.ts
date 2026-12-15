import { getContent } from './content';
import { resolvePhoto } from './photos';

// ONLY THE CATEGORIES OF `src/data/sections/cargo.md` WITH A PHOTO, IN ORDER: THE PHOTO VIEWER AND THE STRUCTURED DATA USE THEM
export const getCargoCategoriesWithPhotos = async () => {
  const { categories } = await getContent('cargo');
  
  return categories.flatMap(({ title, photo }) => (photo ? [{ title, photo: resolvePhoto(photo) }] : []));
};
