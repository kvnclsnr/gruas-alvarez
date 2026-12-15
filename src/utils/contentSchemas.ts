import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import { icons as tablerIcons } from '@iconify-json/tabler';
import type { IconName } from '../types/icon';

/*
  SHARED PIECES OF THE CONTENT SCHEMAS (`content.config.ts`): EACH ONE CHECKS A KIND OF FIELD OF THE `.md` FILES OF `src/data/`
  AND EXPLAINS, IN SPANISH, WHAT IS WRONG WHEN A VALUE DOES NOT FIT, SO A CONTENT MISTAKE STOPS THE BUILD WITH A CLEAR MESSAGE
  
  THEIR PROBLEMS ARE REPORTED AS CUSTOM ISSUES: ASTRO REWRITES ZOD'S OWN MESSAGES FOR A MISSING FIELD OR A WRONG TYPE
  (IN ENGLISH), BUT SHOWS A CUSTOM ONE AS IT IS
*/

type Problems = string | readonly string[] | undefined;

const reportProblems = (context: z.RefinementCtx, problems: Problems) => {
  const messages = typeof problems === 'string' ? [problems] : (problems ?? []);
  
  messages.forEach((message) => context.addIssue({ code: 'custom', message }));
  
  return messages.length > 0;
};

/*
  A TEXT THAT CANNOT BE MISSING OR LEFT EMPTY, WITH ITS SPACES AT BOTH ENDS REMOVED
  `check` LOOKS FOR WHAT ELSE MAY BE WRONG WITH IT AND RETURNS THE PROBLEMS IT FINDS, IF ANY
*/
const checkedText = (check?: (text: string) => Problems) => {
  return z.unknown().transform((value, context) => {
    if (value === undefined || value === null) {
      reportProblems(context, 'Falta este texto.');
      
      return z.NEVER;
    }
    
    if (typeof value !== 'string') {
      reportProblems(context, 'Debe ser un texto: escríbelo entre comillas simples.');
      
      return z.NEVER;
    }
    
    const text = value.trim();
    
    if (reportProblems(context, text === '' ? 'Este texto no puede quedar vacío.' : check?.(text))) return z.NEVER;
    
    return text;
  });
};

export const textSchema = checkedText();

/*
  A GROUP OF FIELDS. A FIELD NOT LISTED IN ITS SCHEMA (A MISSPELLED NAME, FOR EXAMPLE) IS REPORTED INSTEAD OF IGNORED,
  AND A MISSING GROUP REPORTS EACH OF ITS FIELDS AS MISSING
*/
export const fieldsSchema = <Shape extends z.ZodRawShape>(shape: Shape) => {
  const fieldNames = Object.keys(shape);
  
  return z.preprocess((value, context) => {
    if (value === undefined) return {};
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      Object.keys(value)
        .filter((name) => !fieldNames.includes(name))
        .forEach((name) => {
          context.addIssue({
            code: 'custom',
            path: [name],
            message: `«${name}» no es un campo válido aquí. Revisa cómo está escrito; los campos posibles son: ${fieldNames.join(', ')}.`,
          });
        });
    }
    
    return value;
  }, z.object(shape));
};

// A LIST OF ITEMS, WITH ONE AT LEAST
export const listSchema = <Item extends z.ZodTypeAny>(item: Item) => {
  return z.preprocess(
    (value) => value ?? [],
    z.array(item).min(1, 'Falta esta lista o está vacía: agrega al menos un elemento, cada uno empezando con un guion (-).'),
  );
};

/*
  TEXT WITH PARTS STYLED APART. EITHER A PLAIN TEXT, OR A LIST OF PARTS: EACH PART IS A PLAIN TEXT, `highlight: …` (APPLE-GREEN
  TEXT IN AN INK BOX, LIKE «Santa Marta» IN THE HERO) OR `underline: …` (THE APPLE-GREEN LINE THAT DRAWS UNDER «reseña»)
  THE PARTS ARE JOINED WITH ONE SPACE, EXCEPT BEFORE A PART THAT STARTS WITH A PUNCTUATION MARK (`RichText.astro`)
*/
const richTextStyles = ['highlight', 'underline'] as const;

export type RichTextStyle = (typeof richTextStyles)[number];

export interface RichTextSegment {
  text: string;
  style: RichTextStyle | 'plain';
}

const partHelp = 'Cada parte debe ser un texto, `highlight: texto` (texto destacado) o `underline: texto` (texto subrayado).';

const readRichTextPart = (part: unknown): RichTextSegment | null => {
  if (typeof part === 'string') return part.trim() === '' ? null : { text: part.trim(), style: 'plain' };
  
  if (typeof part !== 'object' || part === null || Array.isArray(part)) return null;
  
  const entries = Object.entries(part);
  
  if (entries.length !== 1) return null;
  
  const [style, text] = entries[0];
  
  if (!richTextStyles.includes(style as RichTextStyle) || typeof text !== 'string' || text.trim() === '') return null;
  
  return { text: text.trim(), style: style as RichTextStyle };
};

export const richTextSchema = z.unknown().transform((value, context): RichTextSegment[] => {
  if (typeof value === 'string' && value.trim() !== '') return [{ text: value.trim(), style: 'plain' }];
  
  if (!Array.isArray(value) || value.length === 0) {
    reportProblems(context, `Falta este texto o está vacío. Puede ser un texto o una lista de partes. ${partHelp}`);
    
    return z.NEVER;
  }
  
  const segments = value.map(readRichTextPart);
  
  segments.forEach((segment, index) => {
    if (segment === null) context.addIssue({ code: 'custom', path: [index], message: partHelp });
  });
  
  return segments.every((segment) => segment !== null) ? segments : z.NEVER;
});

// THE WHOLE TEXT OF A RICH TEXT, WITHOUT ITS STYLES (THE SAME SPACING `RichText.astro` USES)
export const startsWithPunctuation = (text: string) => /^[.,;:!?)\]»”]/.test(text);

export const richTextToPlainText = (segments: readonly RichTextSegment[]) => {
  return segments
    .map(({ text }, index) => (index > 0 && !startsWithPunctuation(text) ? ` ${text}` : text))
    .join('');
};

/*
  A TEXT WITH NAMED BLANKS IN BRACES, SUCH AS 'Foto {position} de {count}', FILLED IN BY THE COMPONENT
  IT MUST USE EVERY BLANK GIVEN HERE, AND ONLY THOSE
*/
export const templateSchema = (...blanks: readonly string[]) => {
  const listed = blanks.map((blank) => `{${blank}}`).join(', ');
  
  return checkedText((text) => {
    const used = [...text.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]);
    
    return [
      ...blanks
        .filter((blank) => !used.includes(blank))
        .map((blank) => `Falta {${blank}}. Este texto debe incluir: ${listed}.`),
      ...used
        .filter((blank) => !blanks.includes(blank))
        .map((blank) => `{${blank}} no existe aquí. Solo puedes usar: ${listed}.`),
    ];
  });
};

// A LABEL WITH A SHORT VERSION FOR NARROW SCREENS AND A FULL ONE FOR WIDER SCREENS (`ResponsiveLabel.astro`)
export const responsiveLabelSchema = fieldsSchema({
  short: textSchema,
  full: textSchema,
});

// AN ICON OF THE TABLER SET (https://tabler.io/icons), WRITTEN AS 'tabler:NAME'; IT MUST EXIST IN THE INSTALLED SET
export const iconSchema = checkedText((text) => {
  const name = text.startsWith('tabler:') ? text.slice('tabler:'.length) : '';
  const exists = name in tablerIcons.icons || name in (tablerIcons.aliases ?? {});
  
  if (!exists) {
    return `El ícono «${text}» no existe. Usa 'tabler:' seguido del nombre de un ícono de https://tabler.io/icons, por ejemplo 'tabler:truck'.`;
  }
}).transform((text) => text as IconName);

// A LINK TO A SECTION OF THE PAGE, BY ITS ID: '#servicios'
export const sectionLinkSchema = checkedText((text) => {
  if (!/^#[a-z0-9-]+$/.test(text)) return 'Debe ser # seguido del identificador de una sección, por ejemplo \'#servicios\'.';
}).transform((text) => text as `#${string}`);

// A TIME OF DAY IN 24-HOUR FORMAT, WITH TWO DIGITS FOR THE HOUR: '06:00', '19:00'
export const timeSchema = checkedText((text) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return 'Escribe la hora en formato de 24 horas, con dos cifras: \'06:00\', \'19:00\'.';
});

// A TEXT MADE ONLY OF DIGITS, AS MANY AS `digitCount` ALLOWS (A PHONE NUMBER, A COUNTRY CODE)
export const digitsSchema = (digitCount: RegExp, problem: string) => {
  return checkedText((text) => (digitCount.test(text) ? undefined : problem));
};

/*
  A PHOTO OF `src/assets/photos/`: ITS PATH INSIDE THAT FOLDER ('hero.png', 'cargo/forklift.png'), WHICH MUST EXIST,
  AND A DESCRIPTION OF WHAT IT REALLY SHOWS. `utils/photos.ts` IMPORTS IT FOR ASTRO, WHICH READS ITS SIZE AND MAKES ITS
  WEBP COPIES (`utils/photoImages.ts`)
  
  IT IS A PATH AND NOT ASTRO'S `image()`: AN IMAGE OF A COLLECTION ALWAYS SHIPS ITS ORIGINAL FILE WITH THE PAGE, WHILE AN
  IMPORTED ONE SHIPS ONLY ITS WEBP COPIES
*/
export const photosFolder = 'src/assets/photos';

export const photoSchema = fieldsSchema({
  image: checkedText((path) => {
    if (!/\.(png|jpe?g|webp|avif)$/i.test(path)) return 'Debe ser una imagen .png, .jpg, .webp o .avif.';
    
    if (!existsSync(join(process.cwd(), photosFolder, path))) {
      return `No existe «${photosFolder}/${path}». Escribe la ruta de la foto dentro de ${photosFolder}/, por ejemplo 'cargo/forklift.png'.`;
    }
  }),
  alt: textSchema,
});

// A FILE OF `public/`, SERVED AS IT IS AT A FIXED ADDRESS, WRITTEN FROM THE ROOT OF THE SITE: '/og-image.jpg'
export const publicFileSchema = checkedText((path) => {
  if (!path.startsWith('/') || !existsSync(join(process.cwd(), 'public', path))) {
    return `No existe «public${path.startsWith('/') ? '' : '/'}${path}». Escribe la ruta del archivo dentro de public/, empezando por /: '/og-image.jpg'.`;
  }
});
