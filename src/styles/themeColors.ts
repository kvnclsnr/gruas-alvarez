/*
  THE PAGE BACKGROUND OF EACH THEME, FOR THE BROWSER BAR (`<meta name='theme-color'>`) BEFORE THE STYLES ARE READY
  THEY ARE THE `--background` VALUES OF THE PALETTE IN `global.css` AND MUST STAY IN STEP WITH THEM
  (`public/site.webmanifest` USES THE LIGHT ONE, SINCE A MANIFEST HAS A SINGLE COLOR)
*/
export const themeBackgroundColors = {
  light: '#f9faf7',
  dark: '#0b0e0a',
} as const;
