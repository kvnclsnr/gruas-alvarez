/*
  TEXTS WITH NAMED BLANKS IN BRACES, SUCH AS 'Foto {position} de {count}' (THEIR SCHEMA, `templateSchema`, MAKES SURE EVERY
  BLANK IS THERE AND NO OTHER)
*/

type TemplateValues = Record<string, string | number>;

// THE TEXT WITH EVERY BLANK FILLED IN
export const fillTemplate = (template: string, values: TemplateValues) => {
  return template.replace(/\{([^{}]+)\}/g, (blank, name: string) => (name in values ? String(values[name]) : blank));
};

/*
  THE TEXT CUT AT ITS BLANKS, IN ORDER: PLAIN TEXT AS STRINGS, EACH BLANK AS `{ blank }`, FOR A COMPONENT THAT WRAPS
  THE FILLED-IN VALUES IN THEIR OWN ELEMENTS (THE BOLD NUMBER OF THE VIEWER'S COUNTER, THE <time> OF THE SERVICE HOURS)
*/
export const splitTemplate = (template: string) => {
  return template
    .split(/(\{[^{}]+\})/)
    .filter((part) => part !== '')
    .map((part) => (/^\{[^{}]+\}$/.test(part) ? { blank: part.slice(1, -1) } : part));
};
