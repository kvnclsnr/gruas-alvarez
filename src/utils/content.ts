import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';

/*
  THE CONTENT OF ONE `.md` FILE OF `src/data/` (SEE `content.config.ts`), ALREADY CHECKED AGAINST ITS SCHEMA
  EACH COLLECTION HOLDS EXACTLY ONE FILE: A MISSING OR DUPLICATED ONE STOPS THE BUILD, SAYING WHICH
*/
export const getContent = async <Collection extends CollectionKey>(
  collection: Collection,
): Promise<CollectionEntry<Collection>['data']> => {
  const entries = await getCollection(collection);
  
  if (entries.length !== 1) {
    throw new Error(
      `Se esperaba un solo archivo .md para «${collection}» en src/data/ y se encontraron ${entries.length}. ` +
        'Revisa que exista y que su nombre coincida con el de content.config.ts.',
    );
  }
  
  return entries[0].data;
};
