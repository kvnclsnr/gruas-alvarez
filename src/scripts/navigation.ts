import { animate, stagger } from 'motion';
import { prefersReducedMotion, softEase } from './shared/motion';
import { lockPageScroll, scrollKeys } from './shared/pageScrollLock';

const indicatorSlide = { duration: 0.3, ease: softEase };

// BAND OF THE SCREEN, IN % FROM THE TOP, WHOSE SECTION COUNTS AS THE ONE ON SCREEN
const currentSectionBand = { top: 45, bottom: 50 };

interface SectionTracker {
  // A SECTION LINK STARTED SCROLLING THE PAGE TO THIS SECTION
  startScrollTo: (sectionId: string) => void;
  
  // THAT SCROLL ENDED (ARRIVED, STOPPED, OR THE VISITOR TOOK OVER)
  finishScroll: () => void;
}

/*
  WHILE THE MENU IS OPEN, TAB AND SHIFT + TAB GO ROUND ITS OWN LINKS AND BUTTONS ONLY, SO THE KEYBOARD NEVER REACHES THE PAGE
  HIDDEN BEHIND IT. ONLY THE TAB KEY IS HANDLED: TOUCH, THE MOUSE AND ESCAPE KEEP THE NATIVE POPOVER BEHAVIOR
  RETURNS THE FUNCTION THAT LETS THE KEYBOARD GO
*/
const keepFocusInside = (panel: HTMLElement): (() => void) => {
  // ONLY THE ITEMS ON SCREEN (A HIDDEN ONE HAS NO BOX)
  const focusableItems = () => {
    const items: HTMLElement[] = [];

    panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])').forEach((item) => {
      if (item.getClientRects().length > 0) items.push(item);
    });

    return items;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;

    const items = focusableItems();

    if (items.length === 0) return;

    const step = event.shiftKey ? -1 : 1;
    const currentIndex = document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;

    // FROM OUTSIDE THE MENU, TAB ENTERS AT ITS FIRST ITEM AND SHIFT + TAB AT ITS LAST
    const nextIndex = currentIndex === -1
      ? (step === 1 ? 0 : items.length - 1)
      : (currentIndex + step + items.length) % items.length;

    event.preventDefault();
    items[nextIndex].focus();
  };

  document.addEventListener('keydown', handleKeyDown);

  return () => document.removeEventListener('keydown', handleKeyDown);
};

/*
  ANY LINK INSIDE THE MOBILE MENU CLOSES IT, ITS ITEMS FADE IN WHEN IT OPENS AND THE PAGE BEHIND IT STAYS STILL WHILE IT IS OPEN
  OPENING IT MOVES THE FOCUS TO ITS FIRST ITEM (THE MENU BUTTON IS LEFT BEHIND THE PANEL) AND KEEPS THE KEYBOARD INSIDE
  (`keepFocusInside`). CLOSING IT WITH ESCAPE OR ITS CLOSE BUTTON RETURNS THE FOCUS TO THE MENU BUTTON (NATIVE POPOVER)
*/
const setupMobileMenu = () => {
  const mobileMenu = document.getElementById('mobile-menu');
  const menuList = mobileMenu?.querySelector<HTMLElement>('[data-menu-list]');

  if (!mobileMenu || !menuList) return;

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => mobileMenu.hidePopover());
  });

  let unlockPageScroll: (() => void) | null = null;
  let releaseFocus: (() => void) | null = null;

  mobileMenu.addEventListener('toggle', (event) => {
    const isOpening = event.newState === 'open';

    unlockPageScroll?.();
    unlockPageScroll = isOpening ? lockPageScroll(menuList) : null;

    releaseFocus?.();
    releaseFocus = isOpening ? keepFocusInside(mobileMenu) : null;

    if (isOpening && !mobileMenu.contains(document.activeElement)) {
      mobileMenu.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus({ preventScroll: true });
    }

    if (!isOpening || prefersReducedMotion()) return;
    
    animate(
      mobileMenu.querySelectorAll('[data-menu-item]'),
      { opacity: [0, 1], transform: ['translateX(12px)', 'translateX(0)'] },
      { duration: 0.4, delay: stagger(0.04, { startDelay: 0.08 }), ease: softEase },
    );
  });
};

/*
  SLIDES THE GREEN PILL UNDER THE HOVERED LINK, OR BACK TO THE CURRENT SECTION
  THE LATEST WINS: HOVERING A LINK, OR A CHANGE OF THE CURRENT SECTION (SEE `trackCurrentSection`, WHICH KEEPS THE DESTINATION
  OF A LINK SCROLL AS CURRENT UNTIL THE SCROLL ENDS)
  RETURNS THE FUNCTION THAT TELLS IT THE CURRENT SECTION'S LINK
*/
const setupSlidingIndicator = (navigationLinks: HTMLAnchorElement[]) => {
  const navigationList = document.querySelector<HTMLElement>('[data-nav-list]');
  const indicator = document.querySelector<HTMLElement>('[data-nav-indicator]');
  
  if (!navigationList || !indicator) return () => {};
  
  let currentLink: HTMLAnchorElement | null = null;
  
  // WHERE THE PILL IS OR IS HEADING; UNDEFINED UNTIL ITS FIRST MOVE
  let shownLink: HTMLAnchorElement | null | undefined;
  
  const moveIndicatorTo = (link: HTMLAnchorElement | null) => {
    // ALREADY THERE (OR ON ITS WAY): NO NEW ANIMATION, SO NOTHING JUMPS OR RESTARTS
    if (link === shownLink) return;
    
    shownLink = link;
    
    navigationLinks.forEach((navigationLink) => {
      navigationLink.dataset.underIndicator = String(navigationLink === link);
    });
    
    if (!link) {
      animate(indicator, { opacity: 0 }, { duration: 0.2 });
      return;
    }
    
    const target = {
      x: link.offsetLeft,
      width: link.offsetWidth,
      opacity: 1,
    };
    
    animate(indicator, target, prefersReducedMotion() ? { duration: 0 } : indicatorSlide);
  };
  
  navigationLinks.forEach((link) => {
    link.addEventListener('mouseenter', () => moveIndicatorTo(link));
    link.addEventListener('focus', () => moveIndicatorTo(link));
  });
  
  navigationList.addEventListener('mouseleave', () => moveIndicatorTo(currentLink));
  
  return (link: HTMLAnchorElement | null) => {
    currentLink = link;
    moveIndicatorTo(link);
  };
};

// WHERE THE PAGE STOPS ONCE THE SECTION IS ALIGNED BELOW THE HEADER (`scroll-padding-top`), WITHIN THE SCROLLABLE RANGE
const getSectionScrollTop = (section: HTMLElement): number => {
  const root = document.documentElement;
  const scrollPaddingTop = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  const sectionTop = section.getBoundingClientRect().top + window.scrollY - scrollPaddingTop;
  const maxScrollTop = root.scrollHeight - window.innerHeight;
  
  return Math.min(Math.max(sectionTop, 0), maxScrollTop);
};

/*
  CALLS `onFinish` ONCE THE SCROLL TO THE SECTION ENDS: WHEN THE PAGE ARRIVES (OR ALREADY WAS THERE), WHEN THE BROWSER REPORTS
  THE SCROLL STOPPED SOMEWHERE ELSE (`scrollend`), OR WHEN THE VISITOR TAKES OVER WITH THE WHEEL, A TOUCH DRAG (THE BROWSER
  CANCELS THE POINTER TO PAN) OR A SCROLLING KEY. INPUT WHILE A POPOVER (THE MOBILE MENU) IS OPEN DOES NOT COUNT
  RETURNS A FUNCTION THAT STOPS WATCHING WITHOUT CALLING `onFinish`
*/
const watchSectionScroll = (section: HTMLElement, onFinish: () => void): (() => void) => {
  const startScrollTop = window.scrollY;
  const targetScrollTop = getSectionScrollTop(section);
  
  const hasArrived = () => Math.abs(window.scrollY - targetScrollTop) < 1;
  
  const movesThePage = (event: Event) => !event.defaultPrevented && !document.querySelector(':popover-open');
  
  const handleScroll = () => {
    if (hasArrived()) finish();
  };
  
  // A `scrollend` WITH THE PAGE STILL WHERE IT STARTED BELONGS TO AN EARLIER SCROLL, NOT TO THIS ONE
  const handleScrollEnd = () => {
    if (window.scrollY !== startScrollTop) finish();
  };
  
  const handleWheel = (event: WheelEvent) => {
    if (movesThePage(event)) finish();
  };
  
  const handleTouchPan = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && movesThePage(event)) finish();
  };
  
  const handleKeyDown = (event: KeyboardEvent) => {
    if (scrollKeys.has(event.key) && movesThePage(event)) finish();
  };
  
  const stopWatching = () => {
    window.removeEventListener('scroll', handleScroll);
    window.removeEventListener('scrollend', handleScrollEnd);
    window.removeEventListener('wheel', handleWheel);
    window.removeEventListener('pointercancel', handleTouchPan);
    window.removeEventListener('keydown', handleKeyDown);
  };
  
  const finish = () => {
    stopWatching();
    onFinish();
  };
  
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('scrollend', handleScrollEnd);
  window.addEventListener('wheel', handleWheel, { passive: true });
  window.addEventListener('pointercancel', handleTouchPan);
  window.addEventListener('keydown', handleKeyDown);
  
  // ALREADY THERE: THE PAGE WILL NOT MOVE, SO NO SCROLL EVENT WOULD COME
  if (hasArrived()) finish();
  
  return stopWatching;
};

/*
  MARKS THE LINKS (DESKTOP AND MOBILE) OF THE CURRENT SECTION: THE ONE ON SCREEN OR, WHILE A SECTION LINK SCROLLS THE PAGE,
  ITS DESTINATION. THE SECTIONS PASSED ON THE WAY ARE SKIPPED, SO THE DESKTOP PILL AND THE MOBILE MENU KEEP SHOWING THE CHOSEN ONE
*/
const trackCurrentSection = (
  navigationLinks: HTMLAnchorElement[],
  menuLinks: HTMLAnchorElement[],
  onCurrentLinkChange: (link: HTMLAnchorElement | null) => void,
): SectionTracker => {
  let markedSectionId: string | undefined;
  let scrollTargetId: string | null = null;
  
  const markCurrentSection = (sectionId: string) => {
    if (sectionId === markedSectionId) return;
    
    markedSectionId = sectionId;
    
    const currentHash = `#${sectionId}`;
    
    [...navigationLinks, ...menuLinks].forEach((link) => {
      link.setAttribute('aria-current', String(link.hash === currentHash));
    });
    
    const currentNavigationLink = navigationLinks.find((link) => link.hash === currentHash) ?? null;
    
    onCurrentLinkChange(currentNavigationLink);
  };
  
  // EVERY SECTION IS WATCHED: THOSE WITHOUT A MENU LINK (HERO, PAYMENTS) CLEAR THE HIGHLIGHT
  const sections = [...document.querySelectorAll<HTMLElement>('main > section[id]')];
  
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !scrollTargetId) markCurrentSection(entry.target.id);
      });
    },
    { rootMargin: `-${currentSectionBand.top}% 0px -${100 - currentSectionBand.bottom}% 0px` },
  );
  
  sections.forEach((section) => sectionObserver.observe(section));
  
  // MARKS THE SECTION ON SCREEN RIGHT AWAY: AT THE END OF A LINK SCROLL THE OBSERVER REPORTS THE FINAL POSITION ONLY LATER
  const markSectionOnScreen = () => {
    const bandTop = (window.innerHeight * currentSectionBand.top) / 100;
    const bandBottom = (window.innerHeight * currentSectionBand.bottom) / 100;
    
    const sectionOnScreen = sections.find((section) => {
      const { top, bottom } = section.getBoundingClientRect();
      
      return top < bandBottom && bottom > bandTop;
    });
    
    if (sectionOnScreen) markCurrentSection(sectionOnScreen.id);
  };
  
  return {
    startScrollTo: (sectionId) => {
      scrollTargetId = sectionId;
      markCurrentSection(sectionId);
    },
    
    finishScroll: () => {
      scrollTargetId = null;
      markSectionOnScreen();
    },
  };
};

const isPlainLeftClick = (event: MouseEvent): boolean => {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
};

// SCROLLS TO THE SECTION BELOW THE STICKY HEADER (CSS `scroll-padding-top`) AND MOVES FOCUS THERE, AS A NORMAL JUMP TO #ID WOULD
const scrollToSection = (section: HTMLElement) => {
  section.scrollIntoView({
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    block: 'start',
  });
  
  if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
  
  section.focus({ preventScroll: true });
};

/*
  SAME-PAGE LINKS (#ID) SCROLL TO THEIR SECTION WITHOUT ADDING THE ID TO THE URL OR A HISTORY ENTRY
  MODIFIED CLICKS (NEW TAB, NEW WINDOW) KEEP THE BROWSER DEFAULT, AND WITHOUT JAVASCRIPT THE LINKS STILL WORK AS PLAIN ANCHORS
  WHILE THAT SCROLL RUNS ITS DESTINATION STAYS THE CURRENT SECTION; ONCE IT ENDS, OR THE VISITOR TAKES OVER,
  THE SECTION ON SCREEN IS FOLLOWED AGAIN
*/
const setupSectionLinks = (sectionTracker: SectionTracker) => {
  // THE LATEST LINK WINS: A NEW CLICK STOPS WATCHING THE PREVIOUS SCROLL
  let stopWatchingScroll = () => {};
  
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || !isPlainLeftClick(event) || !(event.target instanceof Element)) return;
    
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    const sectionId = link ? decodeURIComponent(link.hash.slice(1)) : '';
    const section = sectionId ? document.getElementById(sectionId) : null;
    
    if (!section) return;
    
    event.preventDefault();
    stopWatchingScroll();
    sectionTracker.startScrollTo(sectionId);
    stopWatchingScroll = watchSectionScroll(section, sectionTracker.finishScroll);
    
    scrollToSection(section);
  });
};

export const setupNavigation = () => {
  const navigationLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-nav-link]')];
  const menuLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-menu-link]')];
  
  setupMobileMenu();
  
  const setCurrentLink = setupSlidingIndicator(navigationLinks);
  const sectionTracker = trackCurrentSection(navigationLinks, menuLinks, setCurrentLink);
  
  setupSectionLinks(sectionTracker);
};
