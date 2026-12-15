import { onWindowResize } from './shared/windowResize';

/*
  THE MOBILE CONTACT BAR REPEATS THE HERO'S CALL AND WHATSAPP BUTTONS, SO IT SHOWS ONLY ONCE THE VISITOR HAS SCROLLED PAST
  THOSE BUTTONS, AND HIDES AS SOON AS THEY ARE BACK ON SCREEN
  
  - THE VISIBLE AREA STARTS BELOW THE STICKY HEADER: BUTTONS BEHIND IT COUNT AS HIDDEN
  - BUTTONS STILL BELOW THE SCREEN (SMALL PHONES, AT THE TOP OF THE PAGE) KEEP THE BAR HIDDEN: THE VISITOR HAS NOT REACHED THEM YET
  - TO HIDE THE BAR AGAIN THE BUTTONS HAVE TO COME BACK A LITTLE (`hideToleranceInRem`), SO SMALL SCROLLS AROUND THE EDGE
    DO NOT MAKE THE BAR BLINK
*/

const hideToleranceInRem = 1;

// IF FOCUS IS IN THE BAR AS IT HIDES, IT MOVES TO THE SAME ACTION IN THE HERO, WHICH IS THE ONE BACK ON SCREEN
const moveFocusOutOfBar = (bar: HTMLElement, heroActions: Element) => {
  const focusedLink = document.activeElement;
  
  if (!(focusedLink instanceof HTMLAnchorElement) || !bar.contains(focusedLink)) return;
  
  const barLinks = [...bar.querySelectorAll('a')];
  const heroLinks = [...heroActions.querySelectorAll('a')];
  const matchingHeroLink = heroLinks[barLinks.indexOf(focusedLink)];
  
  matchingHeroLink?.focus({ preventScroll: true });
};

const setBarVisibility = (bar: HTMLElement, heroActions: Element, isVisible: boolean) => {
  if (bar.dataset.visible === String(isVisible)) return;
  
  if (!isVisible) moveFocusOutOfBar(bar, heroActions);
  
  bar.dataset.visible = String(isVisible);
  
  // WHILE HIDDEN, ITS LINKS CAN'T BE FOCUSED OR REACHED BY ASSISTIVE TECHNOLOGIES
  bar.inert = !isVisible;
};

// RETURNS THE FUNCTION THAT STOPS OBSERVING
const observeHeroActions = (bar: HTMLElement, heroActions: Element, header: Element | null) => {
  const headerHeight = header?.getBoundingClientRect().height ?? 0;
  const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const hideTolerance = hideToleranceInRem * rootFontSize;
  
  /*
    THE OBSERVED AREA STARTS BELOW THE HEADER AND REACHES DOWN TO THE END OF THE PAGE, SO BUTTONS NOT REACHED YET COUNT LIKE
    VISIBLE ONES AND ONLY BUTTONS LEFT ABOVE IT SHOW THE BAR (A JUMP FROM ABOVE THE SCREEN TO BELOW IT IS CAUGHT TOO)
  */
  const restOfPage = document.documentElement.scrollHeight;
  
  // SHOWS THE BAR ONCE THE BUTTONS ARE FULLY ABOVE THE AREA BELOW THE HEADER
  const showObserver = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) setBarVisibility(bar, heroActions, true);
    },
    { rootMargin: `-${headerHeight}px 0px ${restOfPage}px 0px` },
  );
  
  // HIDES THE BAR WHEN THE BUTTONS ARE BACK BY MORE THAN THE TOLERANCE, OR NOT REACHED YET
  const hideObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) setBarVisibility(bar, heroActions, false);
    },
    { rootMargin: `-${headerHeight + hideTolerance}px 0px ${restOfPage}px 0px` },
  );
  
  showObserver.observe(heroActions);
  hideObserver.observe(heroActions);
  
  return () => {
    showObserver.disconnect();
    hideObserver.disconnect();
  };
};

export const setupMobileContactBar = () => {
  const bar = document.querySelector<HTMLElement>('[data-mobile-contact-bar]');
  const heroActions = document.querySelector('[data-hero-contact-actions]');
  
  if (!bar || !heroActions) return;
  
  const header = document.querySelector('header');
  let stopObserving = observeHeroActions(bar, heroActions, header);
  
  // THE HEADER HEIGHT AND THE FONT SIZE CAN CHANGE WITH THE SCREEN SIZE: OBSERVE AGAIN WITH THE NEW VALUES
  onWindowResize(() => {
    stopObserving();
    stopObserving = observeHeroActions(bar, heroActions, header);
  });
};
