import { animate } from 'motion';
import { prefersReducedMotion, softEase, type CubicBezier } from './shared/motion';

type Theme = 'light' | 'dark';

type ThemeIconName = 'moon' | 'sun';

// THE SAME KEY THE INLINE SCRIPT OF `BaseLayout.astro` READS BEFORE PAINT
const storageKey = 'theme';

const themeChangingClass = 'theme-changing';
const headerPinnedClass = 'header-pinned';

/*
  THE TOGGLE'S ICON PULSE: THE CURRENT ICON SHRINKS A LITTLE, THE OTHER ONE TAKES ITS PLACE AT THE TIGHTEST POINT AND IT GROWS
  BACK TO ITS SIZE, WITH A QUICK BUT GENTLE PRESS AND A SOFT RELEASE
*/
const pulseScale = 0.9;
const pressDuration = 0.08;
const releaseDuration = 0.1;
const pressEase: CubicBezier = [0.33, 0, 0.67, 1];

// THE CSS `ease` CURVE, WHICH THE THEME CROSS-FADE USES
const cssEase: CubicBezier = [0.25, 0.1, 0.25, 1];

// THE ICON ON SCREEN, WHICH MAY STILL BE THE PREVIOUS THEME'S WHILE THE ICON IS PRESSED
let shownIcon: ThemeIconName | null = null;

// EVERY PULSE AND EVERY NAMING OF THE ICONS TAKES A NEW NUMBER, SO A LATE STEP OF AN OLDER SWITCH DOES NOTHING
let pulseCount = 0;
let iconNamingCount = 0;

const getCurrentTheme = (): Theme => {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
};

const applyTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;
  
  // THE BROWSER BAR MATCHES THE PAGE BACKGROUND DEFINED IN THE CSS PALETTE
  const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  
  themeColorMeta?.setAttribute('content', backgroundColor);
  
  // EACH BUTTON CARRIES ITS TWO LABELS (`ThemeToggle.astro`) AND NAMES THE THEME IT SWITCHES TO
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((button) => {
    const nextThemeLabel = theme === 'dark' ? button.dataset.labelToLight : button.dataset.labelToDark;
    
    if (nextThemeLabel) button.setAttribute('aria-label', nextThemeLabel);
  });
};

// APPLIES THE THEME WITH THE ELEMENTS' OWN TRANSITIONS PAUSED, SO EVERY COLOR CHANGES AT ONCE
const applyThemeAtOnce = (theme: Theme) => {
  document.documentElement.classList.add(themeChangingClass);
  applyTheme(theme);
};

const resumeTransitions = () => {
  document.documentElement.classList.remove(themeChangingClass);
};

// WHETHER THE ELEMENT IS FULLY ON SCREEN AND NOT UNDER THE STICKY HEADER OR THE MOBILE CONTACT BAR
const isFullyVisible = (element: Element): boolean => {
  const rect = element.getBoundingClientRect();
  
  if (rect.width === 0) return false;
  
  const header = document.querySelector('header');
  
  if (header?.contains(element)) return true;
  
  const contactBar = document.querySelector('[data-mobile-contact-bar]');
  const isContactBarShown = contactBar?.getAttribute('data-visible') === 'true' && contactBar.getClientRects().length > 0;
  
  const visibleTop = header?.getBoundingClientRect().bottom ?? 0;
  const visibleBottom = isContactBarShown ? contactBar.getBoundingClientRect().top : window.innerHeight;
  
  return rect.top >= visibleTop && rect.bottom <= visibleBottom;
};

/*
  GIVES EACH FULLY VISIBLE HIGHLIGHTED TEXT ITS OWN LAYER FOR THE CROSS-FADE, SO IT SLIDES TO ITS NEW PLACE IN ONE PIECE INSTEAD
  OF FADING BETWEEN TWO POSITIONS (NAMED ELEMENTS ARE DRAWN ABOVE THE REST OF THE PAGE). RETURNS THE CLEANUP
*/
const nameHighlightTexts = (): (() => void) => {
  // AN OPEN MENU SITS ABOVE THE PAGE, AND THE LAYERS WOULD BE DRAWN OVER IT
  if (document.querySelector(':popover-open')) return () => {};
  
  const highlightTexts = [...document.querySelectorAll<HTMLElement>('[data-highlight-text]')].filter(isFullyVisible);
  
  highlightTexts.forEach((highlightText, index) => {
    highlightText.style.viewTransitionName = `highlight-text-${index}`;
  });
  
  return () => {
    highlightTexts.forEach((highlightText) => {
      highlightText.style.viewTransitionName = '';
    });
  };
};

// FIXES THE HEADER IN PLACE FOR THE CROSS-FADE, WITH ITS SPACE KEPT (`SiteHeader.astro`). RETURNS THE CLEANUP
const pinHeader = (): (() => void) => {
  document.documentElement.classList.add(headerPinnedClass);
  
  return () => {
    document.documentElement.classList.remove(headerPinnedClass);
  };
};

const iconForTheme = (theme: Theme): ThemeIconName => (theme === 'dark' ? 'sun' : 'moon');

const getThemeIconGroups = () => [...document.querySelectorAll<HTMLElement>('[data-theme-icons]')];

// SHOWS ONE ICON OVER THE CSS RULE THAT FOLLOWS THE THEME; NULL HANDS THE CHOICE BACK TO CSS
const showIcon = (name: ThemeIconName | null) => {
  document.querySelectorAll<SVGElement>('[data-theme-icon]').forEach((icon) => {
    if (name) {
      icon.style.opacity = icon.dataset.themeIcon === name ? '1' : '0';
    } else {
      icon.style.removeProperty('opacity');
    }
  });
};

/*
  PULSES THE TOGGLE'S ICON WHILE THE THEME ITSELF CHANGES AT ONCE. CALL IT BEFORE THE THEME CHANGES: IT READS THE ICON SHOWING
  UNTIL THEN. A NEW SWITCH WHILE IT PULSES PRESSES AGAIN FROM THE CURRENT SIZE, AND THE ICON THAT MATCHES THE THEME IS THE ONE
  LEFT ONCE IT SETTLES. WITH `isInstant` (REDUCED MOTION) THE ICON CHANGES AT ONCE
*/
const pulseThemeIcon = (themeBefore: Theme, theme: Theme, isInstant: boolean) => {
  const iconGroups = getThemeIconGroups();
  const pulse = ++pulseCount;
  
  if (isInstant) {
    shownIcon = null;
    iconGroups.forEach((iconGroup) => animate(iconGroup, { scale: 1 }, { duration: 0 }));
    showIcon(null);
    return;
  }
  
  // THE PREVIOUS ICON STAYS UNTIL THE PRESS REACHES ITS TIGHTEST POINT
  shownIcon ??= iconForTheme(themeBefore);
  showIcon(shownIcon);
  
  const isCurrentPulse = () => pulse === pulseCount;
  
  iconGroups.forEach((iconGroup) => {
    animate(iconGroup, { scale: pulseScale }, { duration: pressDuration, ease: pressEase }).finished.then(() => {
      if (!isCurrentPulse()) return;
      
      shownIcon = iconForTheme(theme);
      showIcon(shownIcon);
      
      animate(iconGroup, { scale: 1 }, { duration: releaseDuration, ease: softEase }).finished.then(() => {
        if (!isCurrentPulse()) return;
        
        shownIcon = null;
        showIcon(null);
      });
    });
  });
};

// WHETHER THE ELEMENT CAN BE SEEN AND CLICKED AT ITS CENTER (NO OPEN MENU ABOVE IT)
const isOnTop = (element: Element): boolean => {
  const rect = element.getBoundingClientRect();
  
  if (rect.width === 0) return false;
  
  const topElement = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  
  return topElement !== null && element.closest('button')?.contains(topElement) === true;
};

/*
  GIVES THE TOGGLE'S ICONS THEIR OWN LAYER FOR THE CROSS-FADE (SEE `ThemeToggle.astro`), SO THEIR MOVEMENT SHOWS
  RETURNS THE CLEANUP, WHICH DOES NOTHING ONCE A NEWER SWITCH HAS NAMED THEM AGAIN (A QUICK SECOND CLICK SKIPS THE FIRST CROSS-FADE)
*/
const nameThemeIcons = (): { iconGroup: HTMLElement | undefined; clearName: () => void } => {
  const iconGroup = getThemeIconGroups().find(isOnTop);
  
  if (!iconGroup) return { iconGroup, clearName: () => {} };
  
  const naming = ++iconNamingCount;
  
  iconGroup.style.viewTransitionName = 'theme-icons';
  
  return {
    iconGroup,
    clearName: () => {
      if (naming === iconNamingCount) iconGroup.style.viewTransitionName = '';
    },
  };
};

/*
  IN THEIR OWN LAYER THE ICONS ARE DRAWN IN THE NEW THEME'S COLOR FROM THE START, OVER A PAGE STILL FADING FROM THE OLD ONE
  THEIR COLOR FOLLOWS THE SAME CROSS-FADE INSTEAD (ITS DURATION AND THE CSS EASE), SO THEY KEEP THE CONTRAST OF THE REST OF THE PAGE
*/
const blendThemeIconColor = (iconGroup: HTMLElement, colorBefore: string) => {
  const colorAfter = getComputedStyle(iconGroup).color;
  
  if (colorBefore === colorAfter) return;
  
  const duration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--theme-change-duration'));
  
  animate(iconGroup, { color: [colorBefore, colorAfter] }, { duration, ease: cssEase }).finished.then(() => {
    iconGroup.style.removeProperty('color');
  });
};

// CROSS-FADES TO THE NEW THEME WHERE THE BROWSER SUPPORTS IT AND MOTION IS ALLOWED; OTHERWISE THE THEME CHANGES AT ONCE
const switchTheme = (theme: Theme) => {
  if (prefersReducedMotion() || !document.startViewTransition) {
    pulseThemeIcon(getCurrentTheme(), theme, prefersReducedMotion());
    applyThemeAtOnce(theme);
    
    // READING A STYLE MAKES THE BROWSER APPLY THE NEW COLORS BEFORE TRANSITIONS COME BACK
    getComputedStyle(document.body).backgroundColor;
    resumeTransitions();
    return;
  }
  
  const unpinHeader = pinHeader();
  const clearHighlightNames = nameHighlightTexts();
  const { iconGroup: namedIconGroup, clearName: clearIconNames } = nameThemeIcons();
  
  const transition = document.startViewTransition(() => {
    const iconColor = namedIconGroup && getComputedStyle(namedIconGroup).color;
    
    pulseThemeIcon(getCurrentTheme(), theme, false);
    applyThemeAtOnce(theme);
    
    if (namedIconGroup && iconColor) blendThemeIconColor(namedIconGroup, iconColor);
  });
  
  transition.finished.finally(() => {
    unpinHeader();
    clearHighlightNames();
    clearIconNames();
    resumeTransitions();
  });
};

const saveTheme = (theme: Theme) => {
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // THE THEME STILL WORKS FOR THIS VISIT WITHOUT STORAGE
  }
};

const hasSavedTheme = (): boolean => {
  try {
    return localStorage.getItem(storageKey) !== null;
  } catch {
    return false;
  }
};

export const setupThemeToggles = () => {
  applyTheme(getCurrentTheme());
  
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextTheme: Theme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      
      switchTheme(nextTheme);
      saveTheme(nextTheme);
    });
  });
  
  // FOLLOW THE DEVICE SETTING UNTIL THE VISITOR PICKS A THEME
  const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  
  systemDarkQuery.addEventListener('change', (event) => {
    if (hasSavedTheme()) return;
    
    switchTheme(event.matches ? 'dark' : 'light');
  });
};
