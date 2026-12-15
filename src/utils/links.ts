// LINKS TO OTHER SITES (WHATSAPP, GOOGLE MAPS) OPEN IN A NEW TAB; SECTION AND PHONE LINKS KEEP THE DEFAULT BEHAVIOR
export const isExternalLink = (href: string) => href.startsWith('http');

export const getLinkTargetAttributes = (href: string) => {
  const isExternal = isExternalLink(href);
  
  return {
    target: isExternal ? '_blank' : undefined,
    rel: isExternal ? 'noopener' : undefined,
  };
};
