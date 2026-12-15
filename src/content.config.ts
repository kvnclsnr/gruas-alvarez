import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  digitsSchema,
  fieldsSchema,
  iconSchema,
  listSchema,
  photoSchema,
  publicFileSchema,
  responsiveLabelSchema,
  richTextSchema,
  richTextToPlainText,
  sectionLinkSchema,
  templateSchema,
  textSchema,
  timeSchema,
} from './utils/contentSchemas';

/*
  THE PAGE'S CONTENT: ONE `.md` FILE PER PART OF THE PAGE, IN `src/data/`, WITH ITS FIELDS IN THE FRONTMATTER
  - `src/data/site/`: WHAT THE WHOLE PAGE SHARES (BUSINESS DETAILS, SEO, NAVIGATION, HEADER, CONTACT BUTTONS, FOOTER)
  - `src/data/sections/`: ONE FILE PER SECTION, IN THE ORDER OF THE PAGE
  - `src/data/pages/`: THE OTHER PAGES OF THE SITE, ONE FILE EACH (THE 404 PAGE)
  
  EACH FILE IS ITS OWN COLLECTION WITH ITS OWN SCHEMA, SINCE EVERY SECTION HAS A DIFFERENT SHAPE. A MISSING OR INVALID
  FIELD STOPS `astro dev`, `astro build` AND `astro check` WITH THE FILE, THE FIELD AND WHAT IS WRONG
  THE COMPONENTS READ THEM WITH `getContent` (`utils/content.ts`)
*/

// ONE COLLECTION FROM ONE `.md` FILE OF `src/data/site/`, `src/data/sections/` OR `src/data/pages/`
const singleFile = <Schema extends z.ZodTypeAny>(
  folder: 'site' | 'sections' | 'pages',
  fileName: string,
  schema: Schema,
) => {
  return defineCollection({
    loader: glob({ pattern: `${fileName}.md`, base: `./src/data/${folder}` }),
    schema,
  });
};

// A TITLE AND, OPTIONALLY, THE DESCRIPTION UNDER IT (`SectionHeading.astro`)
const headingFields = {
  title: richTextSchema,
  description: textSchema.optional(),
};

const business = singleFile(
  'site',
  'business',
  z
    .object({
      name: textSchema,
      wordmark: richTextSchema,
      city: textSchema,
      region: textSchema,
      regionCode: textSchema,
      country: textSchema,
      countryName: textSchema,
      currency: textSchema,
      phone: fieldsSchema({
        number: digitsSchema(/^\d{10}$/, 'Debe tener los 10 dígitos del número, sin espacios ni +57: \'3176676632\'.'),
        countryCode: digitsSchema(/^\d{1,3}$/, 'Debe ser el código del país, sin +: \'57\'.'),
      }),
      serviceHours: fieldsSchema({
        opens: timeSchema,
        closes: timeSchema,
        text: templateSchema('opens', 'closes'),
      }),
    })
    .superRefine(({ name, wordmark }, context) => {
      if (richTextToPlainText(wordmark) !== name) {
        context.addIssue({
          code: 'custom',
          path: ['wordmark'],
          message: `Las partes de «wordmark» deben formar el nombre exacto del negocio, «${name}».`,
        });
      }
    }),
);

const seo = singleFile(
  'site',
  'seo',
  fieldsSchema({
    title: textSchema,
    description: textSchema,
    shareImage: fieldsSchema({
      src: publicFileSchema,
      alt: textSchema,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    }),
    serviceCatalogName: textSchema,
  }),
);

const navigation = singleFile(
  'site',
  'navigation',
  fieldsSchema({
    desktopLabel: textSchema,
    mobileLabel: textSchema,
    links: listSchema(
        fieldsSchema({
          label: textSchema,
          href: sectionLinkSchema,
          icon: iconSchema,
        }),
      ),
  }),
);

const header = singleFile(
  'site',
  'header',
  fieldsSchema({
    skipLinkLabel: textSchema,
    homeLinkLabel: templateSchema('name'),
    openMenuLabel: textSchema,
    closeMenuLabel: textSchema,
    menuContactPrompt: textSchema,
    themeToggle: fieldsSchema({
      toDarkLabel: textSchema,
      toLightLabel: textSchema,
    }),
  }),
);

const contactActions = singleFile(
  'site',
  'contact-actions',
  fieldsSchema({
    callLabel: textSchema,
    whatsappLabel: textSchema,
    newTabNotice: textSchema,
  }),
);

const footer = singleFile(
  'site',
  'footer',
  fieldsSchema({
    tagline: textSchema,
    sectionsTitle: textSchema,
    sectionsNavigationLabel: textSchema,
    contactTitle: textSchema,
    copyright: templateSchema('year', 'name'),
  }),
);

const hero = singleFile(
  'sections',
  'hero',
  fieldsSchema({
    title: richTextSchema,
    description: textSchema,
    whatsappLabel: responsiveLabelSchema,
    phoneCardLabel: textSchema,
    photo: photoSchema,
  }),
);

const services = singleFile(
  'sections',
  'services',
  fieldsSchema({
    ...headingFields,
    items: listSchema(
        fieldsSchema({
          icon: iconSchema,
          title: textSchema,
          description: textSchema,
          isService: z.boolean().default(true),
        }),
      ),
  }),
);

const cargo = singleFile(
  'sections',
  'cargo',
  fieldsSchema({
    ...headingFields,
    categories: listSchema(
        fieldsSchema({
          title: textSchema,
          photo: photoSchema.optional(),
          isFeatured: z.boolean().default(false),
        }),
      ),
    photoPlaceholder: textSchema,
    privacyNote: textSchema,
    note: fieldsSchema({
      title: textSchema,
      text: textSchema,
    }),
    viewer: fieldsSchema({
      label: textSchema,
      enlargeLabel: templateSchema('category'),
      closeLabel: textSchema,
      previousLabel: textSchema,
      nextLabel: textSchema,
      counter: templateSchema('position', 'count'),
      announcement: templateSchema('category', 'position', 'count'),
    }),
  }),
);

const process = singleFile(
  'sections',
  'process',
  fieldsSchema({
    ...headingFields,
    photo: photoSchema,
    steps: listSchema(
        fieldsSchema({
          title: textSchema,
          description: textSchema,
        }),
      ),
  }),
);

const questions = singleFile(
  'sections',
  'questions',
  fieldsSchema({
    ...headingFields,
    items: listSchema(
        fieldsSchema({
          question: textSchema,
          answer: textSchema,
        }),
      ),
  }),
);

const payments = singleFile(
  'sections',
  'payments',
  fieldsSchema({
    ...headingFields,
    methods: listSchema(
        fieldsSchema({
          name: textSchema,
          kind: textSchema,
          icon: iconSchema,
        }),
      ),
  }),
);

const review = singleFile(
  'sections',
  'review',
  fieldsSchema({
    ...headingFields,
    mapsLabel: responsiveLabelSchema,
  }),
);

const contact = singleFile(
  'sections',
  'contact',
  fieldsSchema({
    ...headingFields,
    cardLabel: textSchema,
  }),
);

const notFound = singleFile(
  'pages',
  'not-found',
  fieldsSchema({
    pageTitle: textSchema,
    pageDescription: textSchema,
    title: richTextSchema,
    description: textSchema,
    homeLabel: textSchema,
  }),
);

export const collections = {
  business,
  seo,
  navigation,
  header,
  contactActions,
  footer,
  hero,
  services,
  cargo,
  process,
  questions,
  payments,
  review,
  contact,
  notFound,
};
