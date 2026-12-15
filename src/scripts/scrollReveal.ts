import { animate } from 'motion';
import { fadeInPhotoOnLoad, prefersReducedMotion, softEase } from './shared/motion';
import { onWindowResize } from './shared/windowResize';

/*
  EVERY ELEMENT MARKED `data-reveal` (A HEADING, A CARD, A PHOTO, A ROW OF A LIST) FADES IN AND RISES A FEW PIXELS ON ITS OWN
  WHEN IT STARTS TO ENTER THE SCREEN. ELEMENTS STILL BELOW THE SCREEN WAIT UNTIL THE VISITOR REACHES THEM
  
  - ELEMENTS THAT ENTER TOGETHER (ONE FRAME OF A FAST SCROLL, OR A GRID ROW) FOLLOW ONE ANOTHER WITH A SHORT STAGGER, IN READING ORDER
  - ONCE STARTED, A REVEAL ALWAYS RUNS TO ITS END AND IS NEVER UNDONE
  - ELEMENTS THE VISITOR SKIPPED (A SECTION LINK OR A JUMP DOWN THE PAGE) ARE SHOWN WITHOUT ANIMATION WHEN THEY END UP ABOVE
    THE SCREEN, SO SCROLLING BACK UP FINDS THEM IN PLACE
  - A PHOTO WAITS BRIEFLY FOR ITS IMAGE, SO THE FRAME AND THE PICTURE RISE TOGETHER; IF THE IMAGE IS STILL LOADING, THE FRAME
    RISES AND THE PICTURE FADES IN ONCE IT IS READY
  - DECORATIVE PARTS INSIDE A REVEALED ELEMENT (`data-reveal-part`) FOLLOW ITS REVEAL A LITTLE LATER (`data-reveal-delay`, IN
    SECONDS): 'draw-x' AND 'draw-y' DRAW A LINE FROM ITS TRANSFORM ORIGIN (AN UNDERLINE, AN ACCENT BAR)
  - A STEP'S CONNECTOR LINE (`data-reveal-connector`) GROWS DOWN TO THE NEXT STEP AS THAT STEP APPEARS
  
  WHERE A REVEAL STARTS: A LITTLE ABOVE THE BOTTOM OF WHAT CAN BE SEEN (`revealLineRatio` OF THE SCREEN HEIGHT). ON PHONES THAT
  BOTTOM IS THE TOP OF THE MOBILE CONTACT BAR WHILE THE BAR IS ON SCREEN, AND THE SCREEN'S OWN BOTTOM WHILE IT IS AWAY, SO THE
  DISTANCE LOOKS THE SAME IN BOTH CASES (`watchContactBar`, `observeElements`)
*/

const revealDuration = 0.55;
const revealDistance = '14px';

// DELAY BETWEEN ELEMENTS ENTERING TOGETHER, AND THE MOST ANY OF THEM WAITS
const staggerStep = 0.07;
const maxStaggerDelay = 0.21;

// HOW LONG A REVEAL WAITS FOR ITS PHOTO BEFORE STARTING WITHOUT IT
const photoWaitInMs = 350;

// THE REVEAL STARTS ONCE THE ELEMENT'S TOP PASSES THIS LINE: THIS SHARE OF THE SCREEN HEIGHT ABOVE THE BOTTOM OF WHAT CAN BE SEEN
const revealLineRatio = 0.08;

const partKeyframes: Record<string, string[]> = {
  'draw-x': ['scaleX(0)', 'scaleX(1)'],
  'draw-y': ['scaleY(0)', 'scaleY(1)'],
};

const revealedElements = new WeakSet<Element>();

/*
  WHETHER THE MOBILE CONTACT BAR COVERS THE BOTTOM OF THE SCREEN, AND ITS HEIGHT. `scripts/mobileContactBar.ts` SHOWS IT BY
  SETTING `data-visible`, AND IT SLIDES IN AND OUT (`MobileContactBar.astro`); FROM THE SMALL BREAKPOINT UP IT IS NOT DRAWN AT ALL
  
  IT COUNTS AS COVERING FROM THE MOMENT IT STARTS TO SLIDE IN, AND UNTIL IT HAS SLID ALL THE WAY OUT: WHILE ANY OF IT SHOWS, THE
  LINE STAYS ABOVE IT, SO NOTHING IS REVEALED BEHIND IT. `onUncover` RUNS WHEN IT STOPS COVERING
*/
const watchContactBar = (onUncover: () => void) => {
  const bar = document.querySelector<HTMLElement>('[data-mobile-contact-bar]');
  
  const isDrawn = () => bar !== null && bar.getClientRects().length > 0;
  const isShown = () => bar?.dataset.visible === 'true';
  
  let isSlidingOut = false;
  
  const stopSlidingOut = () => {
    if (!isSlidingOut) return;
    
    isSlidingOut = false;
    
    if (!isShown()) onUncover();
  };
  
  if (bar) {
    new MutationObserver(() => {
      if (isShown()) {
        isSlidingOut = false;
        return;
      }
      
      // WITHOUT A SLIDE (REDUCED MOTION, OR NOT DRAWN) IT IS GONE AT ONCE
      const slides = isDrawn() && parseFloat(getComputedStyle(bar).transitionDuration) > 0;
      
      isSlidingOut = slides;
      
      if (!slides) onUncover();
    }).observe(bar, { attributes: true, attributeFilter: ['data-visible'] });
    
    bar.addEventListener('transitionend', (event) => {
      if (event.target === bar && event.propertyName === 'translate') stopSlidingOut();
    });
    
    bar.addEventListener('transitioncancel', (event) => {
      if (event.target === bar && event.propertyName === 'translate') stopSlidingOut();
    });
  }
  
  return {
    isCovering: () => isDrawn() && (isShown() || isSlidingOut),
    getHeight: () => (isDrawn() ? (bar?.offsetHeight ?? 0) : 0),
  };
};

// THE LINE DRAWN DOWN TO THIS ELEMENT FROM THE ONE BEFORE IT (THE STEPS OF THE PROCESS)
const getIncomingConnector = (element: HTMLElement): HTMLElement | null => {
  return element.previousElementSibling?.querySelector<HTMLElement>(':scope > [data-reveal-connector]') ?? null;
};

const getParts = (element: HTMLElement) => {
  return [...element.querySelectorAll<HTMLElement>('[data-reveal-part]')];
};

const revealParts = (element: HTMLElement, delay: number) => {
  getParts(element).forEach((part) => {
    const keyframes = partKeyframes[part.dataset.revealPart ?? ''];
    
    if (!keyframes) return;
    
    animate(
      part,
      { transform: [...keyframes] },
      {
        duration: revealDuration,
        delay: delay + Number(part.dataset.revealDelay ?? 0),
        ease: softEase,
      },
    );
  });
};

const showAtOnce = (element: HTMLElement) => {
  element.style.opacity = '1';
  
  getParts(element).forEach((part) => {
    part.style.transform = 'none';
  });
  
  const connector = getIncomingConnector(element);
  
  if (connector) connector.style.transform = 'none';
};

// RESOLVES WHEN THE IMAGE CAN BE PAINTED (TRUE), OR AFTER THE WAIT (FALSE)
const waitForPhoto = (image: HTMLImageElement): Promise<boolean> => {
  if (image.complete) return Promise.resolve(true);
  
  // LAZY IMAGES NOT REQUESTED YET START LOADING NOW
  image.loading = 'eager';
  
  const ready = image.decode().then(
    () => true,
    () => true,
  );
  
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), photoWaitInMs));
  
  return Promise.race([ready, timeout]);
};

const reveal = async (element: HTMLElement, delay: number) => {
  const image = element.querySelector('img');
  
  if (image && !(await waitForPhoto(image)) && !image.complete) fadeInPhotoOnLoad(image);
  
  const transition = { duration: revealDuration, delay, ease: softEase };
  
  animate(
    element,
    { opacity: [0, 1], transform: [`translateY(${revealDistance})`, 'translateY(0)'] },
    transition,
  );
  
  revealParts(element, delay);
  
  // THE LINE FROM THE STEP ABOVE GROWS DOWN TO THIS ONE, ON THE SAME TRIGGER AND CLOCK
  const connector = getIncomingConnector(element);
  
  if (connector) animate(connector, { transform: ['scaleY(0)', 'scaleY(1)'] }, transition);
};

// READING ORDER: TOP TO BOTTOM, THEN LEFT TO RIGHT
const byReadingOrder = (first: ElementPlace, second: ElementPlace) => {
  const rowDifference = first.boundingClientRect.top - second.boundingClientRect.top;
  
  if (Math.abs(rowDifference) > 4) return rowDifference;
  
  return first.boundingClientRect.left - second.boundingClientRect.left;
};

// WHERE AN ELEMENT IS ON SCREEN, AS AN OBSERVER REPORTS IT OR AS MEASURED WHEN THE CONTACT BAR GOES AWAY
interface ElementPlace {
  target: Element;
  boundingClientRect: DOMRectReadOnly;
}

/*
  THE ELEMENTS START HIDDEN ONLY WHILE THE PAGE CARRIES 'reveal-ready' (`BaseLayout.astro`). IF THAT CLASS IS GONE, A SCRIPT OF THE
  PAGE FAILED AND THEY ARE ALREADY SHOWN: ANIMATING THEM WOULD START FROM 0 AND MAKE THEM BLINK OUT, SO THEY STAY AS THEY ARE
*/
const isRevealReady = () => document.documentElement.classList.contains('reveal-ready');

// STARTS THE REVEALS OF ELEMENTS THAT PASSED THE LINE: SKIPPED ONES AT ONCE, THE OTHERS ANIMATED IN READING ORDER
const startReveals = (places: ElementPlace[]) => {
  const entering: ElementPlace[] = [];
  const canAnimate = isRevealReady();
  
  places.forEach((place) => {
    const element = place.target;
    
    if (!(element instanceof HTMLElement) || revealedElements.has(element)) return;
    
    revealedElements.add(element);
    
    // SKIPPED (IT IS ALREADY ABOVE THE SCREEN), OR ALREADY SHOWN BY THE PAGE
    if (!canAnimate || place.boundingClientRect.bottom <= 0) {
      showAtOnce(element);
    } else {
      entering.push(place);
    }
  });
  
  entering.sort(byReadingOrder).forEach((place, index) => {
    if (place.target instanceof HTMLElement) reveal(place.target, Math.min(index * staggerStep, maxStaggerDelay));
  });
};

/*
  WATCHES THE ELEMENTS STILL HIDDEN AGAINST TWO LINES, BOTH `revealLineRatio` OF THE SCREEN HEIGHT ABOVE A BOTTOM EDGE:
  - THE SCREEN LINE, OVER THE SCREEN'S OWN BOTTOM: IT REVEALS WHILE THE CONTACT BAR IS AWAY (AND ALWAYS ON LARGER SCREENS)
  - THE BAR LINE, OVER THE TOP OF THE CONTACT BAR (HIGHER BY THE BAR'S HEIGHT): IT REVEALS WHILE THE BAR COVERS THE SCREEN
  ELEMENTS PAST THE SCREEN LINE WAIT WHILE THE BAR COVERS THE SCREEN, AND ARE REVEALED AS SOON AS IT STOPS COVERING
  
  WHETHER THE BAR COVERS THE SCREEN IS CHECKED ON THE NEXT FRAME: A JUMP DOWN THE PAGE BRINGS ELEMENTS PAST THE SCREEN LINE AND
  SHOWS THE BAR IN THE SAME FRAME, AND THE BAR MAY LEARN IT LATER IN THAT FRAME THAN THIS SCRIPT
  
  THE OBSERVED AREAS REACH FAR ABOVE THE SCREEN, SO AN ELEMENT PASSED IN ONE JUMP IS STILL REPORTED
*/
const observeElements = (elements: HTMLElement[], contactBar: ReturnType<typeof watchContactBar>) => {
  const screenLine = Math.round(window.innerHeight * revealLineRatio);
  const barLine = screenLine + contactBar.getHeight();
  
  const pastScreenLine = new Set<Element>();
  let isCheckScheduled = false;
  
  const stopObserving = (element: Element) => {
    pastScreenLine.delete(element);
    screenLineObserver.unobserve(element);
    barLineObserver.unobserve(element);
  };
  
  const reportPlaces = (places: ElementPlace[]) => {
    places.forEach((place) => stopObserving(place.target));
    startReveals(places);
  };
  
  // REVEALS THE ELEMENTS PAST THE SCREEN LINE, WHERE THEY ARE NOW, UNLESS THE BAR COVERS THE SCREEN
  const revealPastScreenLine = () => {
    if (contactBar.isCovering() || !pastScreenLine.size) return;
    
    reportPlaces([...pastScreenLine].map((element) => ({ target: element, boundingClientRect: element.getBoundingClientRect() })));
  };
  
  const screenLineObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          pastScreenLine.add(entry.target);
        } else {
          pastScreenLine.delete(entry.target);
        }
      });
      
      if (isCheckScheduled || !pastScreenLine.size) return;
      
      isCheckScheduled = true;
      
      requestAnimationFrame(() => {
        isCheckScheduled = false;
        revealPastScreenLine();
      });
    },
    { rootMargin: `100000px 0px -${screenLine}px 0px` },
  );
  
  const barLineObserver = new IntersectionObserver(
    (entries) => reportPlaces(entries.filter((entry) => entry.isIntersecting)),
    { rootMargin: `100000px 0px -${barLine}px 0px` },
  );
  
  elements.forEach((element) => {
    if (revealedElements.has(element)) return;
    
    screenLineObserver.observe(element);
    barLineObserver.observe(element);
  });
  
  return {
    // THE BAR WENT AWAY
    revealWaiting: revealPastScreenLine,
    
    stop: () => {
      screenLineObserver.disconnect();
      barLineObserver.disconnect();
    },
  };
};

export const setupScrollReveal = () => {
  // ON REDUCED MOTION, OR IF A FAILED SCRIPT ALREADY SHOWED THE ELEMENTS, THEY STAY IN PLACE WITHOUT REVEALS
  if (prefersReducedMotion() || !isRevealReady()) {
    document.documentElement.classList.remove('reveal-ready');
    return;
  }
  
  const elements = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  const contactBar = watchContactBar(() => observer.revealWaiting());
  let observer = observeElements(elements, contactBar);
  
  // THE LINES DEPEND ON THE SCREEN HEIGHT (BROWSER BARS INCLUDED) AND ON THE CONTACT BAR (PHONES ONLY): OBSERVE AGAIN
  onWindowResize(() => {
    observer.stop();
    observer = observeElements(elements, contactBar);
  });
};
