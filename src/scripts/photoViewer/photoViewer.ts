import {
  animate,
  clamp,
  cubicBezier,
  stagger,
  type AnimationOptions,
  type AnimationPlaybackControls,
  type DOMKeyframesDefinition,
} from 'motion';
import { easeOutExpo, prefersReducedMotion, softEase, type CubicBezier } from '../shared/motion';
import { lockPageScroll } from '../shared/pageScrollLock';
import {
  applyFlightPose,
  mixFlightPoses,
  mixNumbers,
  pageBand,
  photoTransform,
  restingPose,
  thumbnailBand,
  thumbnailPose,
  thumbnailShape,
  type FlightPose,
  type RestingPlace,
} from './flightGeometry';

/*
  PHOTO VIEWER OF "VEHÍCULOS Y CARGA QUE TRANSPORTAMOS" (`CargoPhotoViewer.astro`): A CAROUSEL
  
  - EACH PHOTO BUTTON OF THE LIST OPENS IT ON ITS PHOTO. CATEGORIES WITHOUT A PHOTO HAVE NO BUTTON AND NO SLIDE
  - THE PHOTO ON SHOW SITS IN THE MIDDLE, WHOLE, WITH ITS CAPTION. THE PREVIOUS AND THE NEXT PHOTO SHOW AT THE SIDES, SMALLER
    AND DIMMED, AS FAR AS THE SCREEN REACHES: THE STAGE SPANS THE WHOLE SCREEN, SO THEY ARE CUT ONLY BY ITS EDGES, AS IF THEY
    WENT ON BEYOND IT. PREVIOUS AND NEXT GO ROUND
  - ARROW KEYS, THE BUTTONS, A TAP ON A SIDE PHOTO AND, ON PHONES, A HORIZONTAL SWIPE MOVE THE WHOLE CAROUSEL ONE PHOTO;
    THE CAPTION OF THE PHOTO THAT LEAVES FADES A LITTLE AHEAD OF IT, AND THE CAPTION OF THE NEW ONE FOLLOWS ITS PHOTO IN
  - OPENING, THE PHOTO GROWS OUT OF ITS THUMBNAIL (WHICH STAYS IN THE LIST) INTO PLACE; AS IT SETTLES, THE SIDE PHOTOS,
    THE CAPTION AND THE CONTROLS APPEAR
  - CLOSING RUNS THE OTHER WAY: THE CONTROLS, THE CAPTION AND THE SIDE PHOTOS LEAVE IN A SHORT CASCADE, THE REVERSE OF THEIR
    ENTRANCE, AS THE PHOTO FLIES BACK ONTO THE THUMBNAIL OF THE PHOTO ON SHOW AND FADES INTO IT
  - WHEN THAT THUMBNAIL IS OFF SCREEN (OR HIDDEN UNDER THE HEADER OR THE BAR) THE PHOTO CANNOT FLY: IT DRIFTS A SHORT WAY IN FROM,
    OR OUT TOWARDS, THE SIDE OF THE SCREEN THE THUMBNAIL IS ON, A LITTLE SMALLER, FADING. THE PAGE NEVER SCROLLS TO FIND IT
  - NEAR ITS THUMBNAIL THE FLYING PHOTO IS CUT WHERE THE STICKY HEADER AND THE MOBILE CONTACT BAR BEGIN, AS IF IT WENT UNDER
    THEM (`flightGeometry.ts`)
  - THE CLOSE BUTTON, ESCAPE, OR A CLICK OR TAP ON ANY EMPTY SPOT CLOSE IT: ANYWHERE BUT THE PHOTO ON SHOW, ITS CAPTION, THE
    BUTTONS AND THE PART OF A SIDE PHOTO THAT SHOWS (WHICH BRINGS THAT PHOTO TO THE MIDDLE). ONLY A PRESS THAT STARTS AND ENDS ON
    THE SAME KIND OF SPOT COUNTS, SO A DRAG FROM A PHOTO TO AN EMPTY SPOT CLOSES NOTHING
  - WHILE IT IS OPEN, FOCUS STAYS INSIDE AND THE PAGE BEHIND IT KEEPS STILL; ON CLOSE, FOCUS GOES BACK TO THE PHOTO BUTTON
    THAT OPENED IT AND THE PAGE IS WHERE IT WAS
  - WITH REDUCED MOTION NOTHING MOVES: IT OPENS AND CHANGES AT ONCE, AND CLOSES WITH A SHORT FADE
  
  EVERY ANIMATION STARTS FROM WHERE ITS ELEMENT IS ON SCREEN AT THAT MOMENT, SO A CHANGE CAN INTERRUPT ANOTHER
  (FAST CLICKS, A SWIPE DURING A CHANGE) WITHOUT ANYTHING JUMPING
*/

interface Slide {
  element: HTMLElement;
  image: HTMLImageElement;
  caption: HTMLElement;
  announcement: string;
}

// WHERE A SLIDE IS IN THE CAROUSEL: ITS MOVE FROM THE MIDDLE, ITS SCALE AND ITS OPACITY
interface SlidePose {
  x: number;
  scale: number;
  opacity: number;
}

// A WAY FOR A SLIDE TO GO FROM A PROGRESS BETWEEN 0 AND 1 TO A POSE
type SlidePath = (progress: number) => SlidePose;

interface Timing {
  duration: number;
  delay?: number;
  ease: CubicBezier;
}

/*
  THE SIZES THE CAROUSEL IS DRAWN WITH: HALF THE WIDTH OF ITS WINDOW (THE STAGE), THE GAP BETWEEN PHOTOS AND EACH PHOTO'S
  WIDTH (ITS BOX, BEFORE ANY SCALE)
*/
interface CarouselLayout {
  halfWindow: number;
  gap: number;
  widths: Map<Slide, number>;
}

// HOW THE RUNNING CAROUSEL MOVEMENT TAKES EACH SLIDE, AND WHEN IT STARTED, IN SECONDS
interface CarouselCourse {
  targets: Map<Slide, SlidePose>;
  pose: (slide: Slide, progress: number) => SlidePose;
  timing: Timing;
  startedAt: number;
}

// THE PHOTO FLYING TO OR FROM ITS THUMBNAIL, AND WHERE IT IS
interface Flight {
  image: HTMLImageElement;
  pose: FlightPose;
}

interface Swipe {
  pointerId: number;
  startX: number;
  startY: number;
  isHorizontal: boolean | null;
  starts: Map<Slide, SlidePose>;
  layout: CarouselLayout | null;
  offset: number;
}

type Step = 1 | -1;

// WHAT IS UNDER A POINT OF THE OPEN VIEWER: THE PHOTO ON SHOW OR ITS CAPTION, A BUTTON, A SIDE PHOTO (ITS STEP) OR EMPTY SPACE
type Spot = 'photo' | 'button' | Step | 'empty';

// THE SIDE PHOTOS: A LITTLE SMALLER AND DIMMED, SO THE ONE IN THE MIDDLE LEADS
const sideScale = 0.92;
const sideOpacity = 0.55;

const middlePose: SlidePose = { x: 0, scale: 1, opacity: 1 };

// ONE STEP OF THE CAROUSEL, AND THE SETTLE BACK AFTER A SWIPE THAT WAS NOT LONG ENOUGH
const carouselStep: Timing = { duration: 0.45, ease: softEase };
const carouselSettle: Timing = { duration: 0.3, ease: softEase };

// OPENING, IN A SHORT CASCADE ONCE THE PHOTO IS NEARLY IN PLACE: THE SIDE PHOTOS, ITS CAPTION, THEN THE CONTROLS
const openingFlight: Timing = { duration: 0.55, ease: easeOutExpo };
const sidesEntrance: Timing = { duration: 0.4, delay: 0.2, ease: softEase };
const openingCaptionDelay = 0.22;
const openingControlsDelay = 0.26;

// HOW FAR THE SIDE PHOTOS COME IN FROM, TOWARDS THE MIDDLE, IN PIXELS
const sidesEntranceShift = 24;

// OPENING, THE CAPTION RISES INTO PLACE FROM `captionDrop` PIXELS LOWER AS ITS PHOTO SETTLES
const captionEntrance: Timing = { duration: 0.4, ease: softEase };
const captionDrop = 6;

/*
  ON A CHANGE EACH CAPTION MOVES WITH ITS OWN PHOTO, A LITTLE AHEAD OF IT: THE ONE THAT LEAVES SLIDES `captionShift` PIXELS FURTHER
  AND FADES OUT AT ONCE; THE NEW ONE COMES IN FROM `captionShift` PIXELS BEHIND ITS PLACE AND SETTLES JUST AFTER THE PHOTO
*/
const captionShift = 16;
const captionDeparture: AnimationOptions = { duration: 0.15, ease: 'easeOut' };
const captionArrival: Timing = { duration: 0.38, delay: 0.1, ease: softEase };

/*
  WHEN THE THUMBNAIL CANNOT BE FLOWN TO OR FROM, THE PHOTO DRIFTS `driftDistance` PIXELS ALONG THE SIDE OF THE SCREEN THE THUMBNAIL
  IS ON, AT `driftScale`: IN, IT SETTLES WITH THE CURVE OF THE FLIGHT AND SHOWS EARLY; OUT, IT SETS OFF GENTLY AND FADES AS IT GOES
*/
const driftDistance = 40;
const driftScale = 0.96;
const driftIn: Timing = { duration: 0.5, ease: easeOutExpo };
const driftInFade: Timing = { duration: 0.28, ease: softEase };
const driftOut: Timing = { duration: 0.34, ease: [0.45, 0, 0.55, 1] };
const driftOutFade: Timing = { duration: 0.28, delay: 0.06, ease: [0.4, 0, 1, 1] };
const driftEnd = driftOut.duration;

/*
  CLOSING, IN THIS ORDER:
  - THE DETAILS LEAVE IN A SHORT CASCADE: THE CONTROLS (`controlsExit`) AND THE CAPTION (`captionExit`) SINK A LITTLE AS THEY FADE,
    THE REVERSE OF THEIR ENTRANCE; THE SIDE PHOTOS (`sidesExit`) SLIDE OUT TOWARDS THEIR OWN SIDES AS THEY FADE, OUT OF THE WAY OF
    THE PHOTO. LONG ENOUGH TO BE SEEN GOING, DONE WELL BEFORE THE PHOTO LANDS
  - `returnFlight`: THE PHOTO FLIES BACK TO ITS THUMBNAIL, PICKING UP SPEED OVER ITS FIRST FRAMES AND SETTLING WELL BEFORE THE END
  - OR, WITH ITS THUMBNAIL OFF SCREEN, IT DRIFTS OUT TOWARDS IT (`driftOut`)
  - `scrimExit`: THE BACKGROUND CLEARS BEFORE THE HANDOVER, OR THE THUMBNAIL WOULD SHOW THROUGH IT A LITTLE DARKER AT THE VERY END;
    WITH A DRIFT IT CLEARS WITH THE PHOTO
  - `handover`: ONCE STILL OVER ITS THUMBNAIL, THE PHOTO FADES INTO IT, SO THE THUMBNAIL AND ITS ENLARGE BADGE COME BACK SOFTLY
*/
const detailsEase: CubicBezier = [0.4, 0, 0.6, 1];
const controlsExit = { duration: 0.2, stagger: 0.03 };
const captionExit: Timing = { duration: 0.2, delay: 0.03, ease: detailsEase };
const sidesExit: Timing = { duration: 0.24, delay: 0.05, ease: detailsEase };

// HOW FAR THE SIDE PHOTOS SLIDE OUT, AWAY FROM THE MIDDLE, IN PIXELS
const sidesExitShift = 32;

const returnFlight: Timing = { duration: 0.42, delay: 0.04, ease: [0.3, 0.6, 0.1, 1] };
const flightEnd = (returnFlight.delay ?? 0) + returnFlight.duration;

const scrimExit: AnimationOptions = { duration: 0.3, ease: 'easeInOut' };
const scrimDriftExit: AnimationOptions = { duration: driftEnd, ease: 'easeInOut' };

const handover: AnimationOptions = { duration: 0.12, delay: flightEnd - 0.12, ease: 'easeIn' };

// WITH REDUCED MOTION THE VIEWER ONLY FADES OUT
const reducedMotionExit: AnimationOptions = { duration: 0.15, ease: 'easeOut' };

// A SWIPE CHANGES THE PHOTO ONCE IT TRAVELS THIS FAR (OR A FIFTH OF THE PHOTO, IF LESS)
const swipeDistance = 80;

// A FINGER HAS TO MOVE THIS FAR BEFORE THE SWIPE DECIDES BETWEEN HORIZONTAL AND VERTICAL
const swipeSlop = 10;

// AFTER A SWIPE THE BROWSER MAY STILL SEND A CLICK WHERE THE FINGER LIFTED, AND IT MUST NOT ACT
const swipeClickDelay = 400;

// AN ELEMENT'S OPACITY, MOVE AND SCALE ON SCREEN NOW, MID-ANIMATION INCLUDED
const currentLook = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  const matrix = new DOMMatrix(style.transform);
  
  return { opacity: parseFloat(style.opacity), x: matrix.m41, y: matrix.m42, scale: matrix.a };
};

const moveY = (y: number) => `translateY(${y}px)`;
const moveCaption = (x: number, y: number) => `translate(${x}px, ${y}px)`;

const isSamePose = (first: SlidePose, second: SlidePose) => {
  return first.x === second.x && first.scale === second.scale && first.opacity === second.opacity;
};

const mixSlidePoses = (from: SlidePose, to: SlidePose, progress: number): SlidePose => {
  return {
    x: mixNumbers(from.x, to.x, progress),
    scale: mixNumbers(from.scale, to.scale, progress),
    opacity: mixNumbers(from.opacity, to.opacity, progress),
  };
};

// THE PHOTO IS DRAWN ONLY ONCE IT IS DECODED, SO IT NEVER SHOWS HALF DRAWN
const whenDecoded = async (image: HTMLImageElement) => {
  try {
    await image.decode();
  } catch {
    // A PHOTO THAT CANNOT BE DECODED STILL OPENS, WITH ITS EMPTY BOX
  }
};

// THE VIEWER'S PARTS, OR NULL WHEN THE PAGE HAS NO VIEWER OR ITS PHOTO BUTTONS AND SLIDES DO NOT MATCH
const findViewerParts = () => {
  const viewer = document.querySelector<HTMLDialogElement>('[data-photo-viewer]');
  
  if (!viewer) return null;
  
  const findPart = <Part extends HTMLElement = HTMLElement>(name: string) => {
    return viewer.querySelector<Part>(`[data-photo-viewer-${name}]`);
  };
  
  const scrim = findPart('scrim');
  const announcer = findPart('announcer');
  const frame = findPart('frame');
  const group = findPart('group');
  const stage = findPart('stage');
  const closeButton = findPart<HTMLButtonElement>('close');
  
  if (!scrim || !announcer || !frame || !group || !stage || !closeButton) return null;
  
  const slides: Slide[] = [];
  
  for (const element of viewer.querySelectorAll<HTMLElement>('[data-photo-viewer-slide]')) {
    const image = element.querySelector<HTMLImageElement>('[data-photo-viewer-image]');
    const caption = element.querySelector<HTMLElement>('[data-photo-viewer-caption]');
    
    if (!image || !caption) return null;
    
    slides.push({ element, image, caption, announcement: element.dataset.photoAnnouncement ?? '' });
  }
  
  const triggers = [...document.querySelectorAll<HTMLButtonElement>('[data-photo-viewer-trigger]')];
  
  if (triggers.length === 0 || triggers.length !== slides.length) return null;
  
  return {
    viewer,
    scrim,
    announcer,
    frame,
    group,
    stage,
    closeButton,
    previousButton: findPart<HTMLButtonElement>('previous'),
    nextButton: findPart<HTMLButtonElement>('next'),
    chrome: [...viewer.querySelectorAll<HTMLElement>('[data-photo-viewer-chrome]')],
    triggers,
    slides,
    
    // THE PAGE'S BARS THAT COVER THE LIST: THE STICKY HEADER AND THE MOBILE CONTACT BAR
    pageCovers: [...document.querySelectorAll<HTMLElement>('header, [data-mobile-contact-bar]')],
  };
};

export const setupPhotoViewer = () => {
  const parts = findViewerParts();
  
  if (!parts) return;
  
  const {
    viewer,
    scrim,
    announcer,
    frame,
    group,
    stage,
    closeButton,
    previousButton,
    nextButton,
    chrome,
    triggers,
    slides,
    pageCovers,
  } = parts;
  
  const thumbnails = triggers.map((trigger) => trigger.querySelector('img'));
  const hasSeveralPhotos = slides.length > 1;
  const buttons = [closeButton, previousButton, nextButton].filter((button) => button !== null);
  
  // THE CORNER RADIUS OF THE PHOTOS, FROM CSS
  const photoRadius = parseFloat(getComputedStyle(slides[0].image).borderTopLeftRadius) || 16;
  
  let currentIndex = 0;
  let openedFrom: HTMLButtonElement | null = null;
  let unlockPageScroll: (() => void) | null = null;
  let isClosing = false;
  
  // EVERY CHANGE TAKES A NEW NUMBER, SO A LATE STEP OF AN OLDER CHANGE DOES NOTHING
  let changeNumber = 0;
  
  // WITH TWO PHOTOS THE OTHER ONE IS ON ONE SIDE ONLY, THE SIDE IT WAS LEFT ON: 1 AFTER THE PHOTO ON SHOW (RIGHT), -1 BEFORE IT
  let lean: Step = 1;
  
  // WHERE EACH SLIDE IS NOW, AND THE LAYOUT IT WAS LAST DRAWN WITH
  const slidePoses = new Map<Slide, SlidePose>();
  const drawnLayouts = new Map<Slide, CarouselLayout>();
  
  // THE CAROUSEL'S RUNNING MOVEMENT (ONE FOR ALL THE SLIDES), ITS NUMBER AND ITS COURSE
  let carouselMove: AnimationPlaybackControls | null = null;
  let carouselMoveNumber = 0;
  let carouselCourse: CarouselCourse | null = null;
  
  let flight: Flight | null = null;
  let flightAnimation: AnimationPlaybackControls | null = null;
  
  // THE RUNNING DRIFT OF THE PHOTO ON SHOW, WHEN ITS THUMBNAIL CANNOT BE FLOWN TO
  let driftAnimations: AnimationPlaybackControls[] = [];
  
  // WHAT THE PRESS NOW UNDER WAY STARTED ON; A CLICK ACTS ONLY IF IT ENDS ON THE SAME KIND OF SPOT
  let pressedSpot: Spot | null = null;
  
  // THE RUNNING ANIMATION OF EACH CAPTION
  const captionAnimations = new Map<Slide, AnimationPlaybackControls>();
  
  let swipe: Swipe | null = null;
  let lastSwipeEnd = 0;
  
  // HOW FAR THE SLIDE AT `index` IS FROM THE ONE AT `center`, GOING ROUND: FROM -N/2 TO N/2
  const offsetFrom = (center: number, index: number, side = lean) => {
    let offset = (index - center + slides.length) % slides.length;
    
    if (offset > slides.length / 2 || (offset === slides.length / 2 && side < 0)) offset -= slides.length;
    
    return offset;
  };
  
  const measureCarousel = (): CarouselLayout => {
    return {
      halfWindow: stage.clientWidth / 2,
      gap: parseFloat(getComputedStyle(stage).columnGap) || 0,
      widths: new Map(slides.map((slide) => [slide, slide.element.offsetWidth])),
    };
  };
  
  /*
    WHERE EVERY SLIDE RESTS AROUND THE ONE AT `center`: IT IN THE MIDDLE, ITS NEIGHBORS AT THE SIDES (DIMMED), THE NEXT ONES OUT
    HIDDEN JUST BEYOND THEM, AND THE REST HIDDEN FAR OUT
  */
  const posesAround = (center: number, layout: CarouselLayout, side = lean) => {
    const poses = new Map<Slide, SlidePose>([[slides[center], middlePose]]);
    const width = (slide: Slide) => layout.widths.get(slide) ?? 0;
    
    for (const direction of [1, -1]) {
      let x = 0;
      let reach = width(slides[center]) / 2;
      
      for (let distance = 1; distance <= 2; distance++) {
        const index = (center + direction * distance + slides.length * 2) % slides.length;
        const slide = slides[index];
        
        if (poses.has(slide) || offsetFrom(center, index, side) !== direction * distance) break;
        
        const halfWidth = (width(slide) * sideScale) / 2;
        
        x += direction * (reach + layout.gap + halfWidth);
        reach = halfWidth;
        poses.set(slide, { x, scale: sideScale, opacity: distance === 1 ? sideOpacity : 0 });
      }
    }
    
    slides.forEach((slide, index) => {
      if (poses.has(slide)) return;
      
      const direction = Math.sign(offsetFrom(center, index, side)) || 1;
      
      poses.set(slide, { x: direction * layout.halfWindow * 3, scale: sideScale, opacity: 0 });
    });
    
    return poses;
  };
  
  /*
    DRAWS A SLIDE. ITS PHOTO IS CUT STRAIGHT WHERE IT PASSES THE EDGES OF THE CAROUSEL'S WINDOW, AND ITS CORNERS THERE ROUND ONLY
    AS MUCH OF THEM AS IS LEFT, SO THE CUT NEVER LOOKS ROUNDED. A FLYING PHOTO IS CUT BY ITS FLIGHT INSTEAD
    
    A SLIDE THAT HAS NOT MOVED SINCE IT WAS LAST DRAWN WITH THE SAME LAYOUT IS NOT DRAWN AGAIN, SO THE BROWSER RESTYLES
    ONLY THE ONES THAT MOVE
  */
  const drawSlide = (slide: Slide, pose: SlidePose, layout: CarouselLayout) => {
    const drawn = slidePoses.get(slide);
    
    slidePoses.set(slide, pose);
    
    if (drawn && drawnLayouts.get(slide) === layout && isSamePose(drawn, pose)) return;
    
    drawnLayouts.set(slide, layout);
    slide.element.style.transform = `translateX(${pose.x}px) scale(${pose.scale})`;
    slide.element.style.opacity = String(pose.opacity);
    
    if (flight?.image === slide.image) return;
    
    const halfWidth = ((layout.widths.get(slide) ?? 0) * pose.scale) / 2;
    const cutLeft = Math.max(0, -layout.halfWindow - (pose.x - halfWidth)) / pose.scale;
    const cutRight = Math.max(0, pose.x + halfWidth - layout.halfWindow) / pose.scale;
    const leftRadius = Math.max(0, photoRadius - cutLeft);
    const rightRadius = Math.max(0, photoRadius - cutRight);
    
    slide.image.style.clipPath =
      cutLeft > 0 || cutRight > 0
        ? `inset(0px ${cutRight}px 0px ${cutLeft}px round ${leftRadius}px ${rightRadius}px ${rightRadius}px ${leftRadius}px)`
        : '';
  };
  
  const stopCarousel = () => {
    carouselMoveNumber++;
    carouselMove?.stop();
    carouselMove = null;
    carouselCourse = null;
  };
  
  // MOVES EVERY SLIDE FROM WHERE IT IS TO `targets`. `paths` CAN GIVE A SLIDE ITS OWN WAY THERE (ONE THAT GOES ROUND THE CAROUSEL)
  const moveCarousel = (
    targets: Map<Slide, SlidePose>,
    timing: Timing,
    paths = new Map<Slide, SlidePath>(),
  ) => {
    stopCarousel();
    
    const layout = measureCarousel();
    const moveNumber = carouselMoveNumber;
    const starts = new Map(slidePoses);
    
    const pose = (slide: Slide, progress: number) => {
      const path = paths.get(slide);
      const target = targets.get(slide) ?? { x: 0, scale: 1, opacity: 0 };
      
      return path ? path(progress) : mixSlidePoses(starts.get(slide) ?? target, target, progress);
    };
    
    const move = animate(0, 1, {
      ...timing,
      onUpdate: (progress) => {
        if (moveNumber !== carouselMoveNumber) return;
        
        slides.forEach((slide) => drawSlide(slide, pose(slide, progress), layout));
      },
    });
    
    carouselMove = move;
    carouselCourse = { targets, pose, timing, startedAt: performance.now() / 1000 };
    
    return move;
  };
  
  /*
    IF THE RUNNING MOVEMENT TAKES `slide` TO THE MIDDLE, RETURNS WHERE IT WILL HAVE TAKEN IT A GIVEN NUMBER OF SECONDS FROM NOW;
    NULL OTHERWISE
  */
  const courseToMiddle = (slide: Slide) => {
    const course = carouselCourse;
    
    if (!course || course.targets.get(slide)?.x !== 0) return null;
    
    const { pose, timing, startedAt } = course;
    const curve = cubicBezier(...timing.ease);
    const elapsed = performance.now() / 1000 - startedAt - (timing.delay ?? 0);
    
    return (later: number) => pose(slide, curve(clamp(0, 1, (elapsed + later) / timing.duration)));
  };
  
  const placeCarousel = (targets: Map<Slide, SlidePose>) => {
    stopCarousel();
    
    const layout = measureCarousel();
    
    targets.forEach((pose, slide) => drawSlide(slide, pose, layout));
  };
  
  // `to` CAN BE A FUNCTION, READ ON EVERY FRAME, SO A THUMBNAIL STILL MOVING INTO PLACE IS FOLLOWED
  const flyImage = (
    slide: Slide,
    place: RestingPlace,
    from: FlightPose,
    to: FlightPose | (() => FlightPose),
    timing: Timing,
  ) => {
    const { image } = slide;
    
    const setPose = (pose: FlightPose) => {
      flight = { image, pose };
      applyFlightPose(image, pose, place, slidePoses.get(slide)?.scale ?? 1);
    };
    
    flightAnimation?.stop();
    
    // IN ITS FIRST POSE FROM NOW, EVEN WHILE IT WAITS FOR ITS DELAY
    setPose(from);
    
    const animation = animate(0, 1, {
      ...timing,
      onUpdate: (progress) => {
        if (flightAnimation !== animation) return;
        
        setPose(mixFlightPoses(from, typeof to === 'function' ? to() : to, progress));
      },
    });
    
    flightAnimation = animation;
    
    return animation;
  };
  
  const stopDrift = () => {
    driftAnimations.forEach((animation) => animation.stop());
    driftAnimations = [];
  };
  
  // ENDS A FLIGHT OR A DRIFT AT ONCE: THE PHOTO IS BACK IN ITS PLACE
  const endFlight = () => {
    flightAnimation?.stop();
    flightAnimation = null;
    
    if (driftAnimations.length > 0) {
      stopDrift();
      slides[currentIndex].image.style.removeProperty('transform');
    }
    
    if (!flight) return;
    
    flight.image.style.removeProperty('transform');
    flight.image.style.removeProperty('clip-path');
    flight = null;
  };
  
  // UP (-1) OR DOWN (1): THE SIDE OF THE PAGE'S BAND A THUMBNAIL THAT CANNOT BE FLOWN TO IS ON
  const thumbnailSide = (trigger: HTMLElement) => {
    const box = trigger.getBoundingClientRect();
    const band = pageBand(pageCovers);
    
    return box.top + box.height / 2 < (band.top + band.bottom) / 2 ? -1 : 1;
  };
  
  // THE PHOTO ON SHOW DRIFTS FROM WHERE IT IS TO A MOVE AND A SCALE, FADING TO `opacity`
  const driftPhoto = (slide: Slide, y: number, scale: number, opacity: number, move: Timing, fade: Timing) => {
    const look = currentLook(slide.image);
    
    stopDrift();
    
    driftAnimations = [
      animate(slide.image, { transform: [photoTransform(look.x, look.y, look.scale || 1), photoTransform(0, y, scale)] }, move),
      animate(slide.image, { opacity: [look.opacity, opacity] }, fade),
    ];
    
    return Promise.all(driftAnimations.map((animation) => animation.finished));
  };
  
  // THE PHOTO'S PLACE, WITHOUT THE MOVE OF A FLIGHT OR OF THE CAROUSEL
  const restingPlace = (slide: Slide): RestingPlace => {
    const { element, image } = slide;
    const heldMoves = [element.style.transform, image.style.transform];
    
    element.style.transform = 'none';
    image.style.transform = 'none';
    
    const slideBox = element.getBoundingClientRect();
    const place = { image: image.getBoundingClientRect(), slideCenterY: slideBox.top + slideBox.height / 2 };
    
    [element.style.transform, image.style.transform] = heldMoves;
    
    return place;
  };
  
  const animateCaption = (slide: Slide, keyframes: DOMKeyframesDefinition, options: AnimationOptions) => {
    captionAnimations.get(slide)?.stop();
    
    const animation = animate(slide.caption, keyframes, options);
    
    captionAnimations.set(slide, animation);
    
    return animation;
  };
  
  const hideCaption = (slide: Slide, x = 0, y = captionDrop) => {
    captionAnimations.get(slide)?.stop();
    slide.caption.style.opacity = '0';
    slide.caption.style.transform = moveCaption(x, y);
  };
  
  const showCaption = (slide: Slide) => {
    captionAnimations.get(slide)?.stop();
    slide.caption.style.removeProperty('opacity');
    slide.caption.style.removeProperty('transform');
  };
  
  // THE CAPTION SETTLES INTO PLACE, FROM WHEREVER IT IS
  const revealCaption = (slide: Slide, timing: Timing) => {
    const { opacity, x, y } = currentLook(slide.caption);
    
    return animateCaption(
      slide,
      { opacity: [opacity, 1], transform: [moveCaption(x, y), moveCaption(0, 0)] },
      timing,
    );
  };
  
  // CLOSING: THE CAPTION FADES AND SINKS A LITTLE, THE WAY IT ROSE IN
  const sinkCaption = (slide: Slide) => {
    const { opacity, x, y } = currentLook(slide.caption);
    
    return animateCaption(
      slide,
      { opacity: [opacity, 0], transform: [moveCaption(x, y), moveCaption(x, y + captionDrop)] },
      captionExit,
    );
  };
  
  // ON A CHANGE: THE CAPTION OF THE PHOTO THAT LEAVES GOES A LITTLE AHEAD OF IT, AND FADES
  const sendCaptionAway = (slide: Slide, step: Step) => {
    const { opacity, x, y } = currentLook(slide.caption);
    
    return animateCaption(
      slide,
      { opacity: [opacity, 0], transform: [moveCaption(x, y), moveCaption(x - step * captionShift, y)] },
      captionDeparture,
    );
  };
  
  // THE CAPTION OF THE NEW PHOTO COMES IN BEHIND IT, UNLESS IT IS STILL ON SCREEN (GOING BACK)
  const bringCaptionIn = (slide: Slide, step: Step) => {
    if (currentLook(slide.caption).opacity === 0) hideCaption(slide, step * captionShift, 0);
    
    return revealCaption(slide, captionArrival);
  };
  
  // MAKES THE SLIDE AT `index` THE ONE ON SHOW: THE GROUP TAKES ITS PROPORTIONS
  const makeCurrent = (index: number) => {
    currentIndex = index;
    
    slides.forEach((slide, slideIndex) => {
      slide.element.inert = slideIndex !== index;
    });
    
    group.style.setProperty('--photo-ratio', slides[index].element.style.getPropertyValue('--photo-ratio'));
  };
  
  const announce = (index: number) => {
    announcer.textContent = slides[index].announcement;
  };
  
  // A NEW WINDOW SIZE LAYS THE CAROUSEL OUT AGAIN, AT REST. LISTENED TO ONLY WHILE THE VIEWER IS OPEN
  const layOutAgain = () => {
    if (isClosing || flight) return;
    
    placeCarousel(posesAround(currentIndex, measureCarousel()));
  };
  
  const resetViewer = () => {
    stopCarousel();
    endFlight();
    stopDrift();
    pressedSpot = null;
    slidePoses.clear();
    drawnLayouts.clear();
    
    slides.forEach((slide) => {
      showCaption(slide);
      
      ['opacity', 'transform', 'clip-path'].forEach((property) => {
        slide.element.style.removeProperty(property);
        slide.image.style.removeProperty(property);
      });
    });
    
    [viewer, scrim, ...chrome].forEach((element) => {
      element.style.removeProperty('opacity');
      element.style.removeProperty('transform');
    });
  };
  
  const open = (index: number, trigger: HTMLButtonElement) => {
    if (viewer.open) return;
    
    const change = ++changeNumber;
    const slide = slides[index];
    const band = thumbnailBand(trigger, pageCovers);
    const thumbnailZoom = currentLook(thumbnails[index] ?? trigger).scale || 1;
    const reducedMotion = prefersReducedMotion();
    
    openedFrom = trigger;
    lean = 1;
    resetViewer();
    makeCurrent(index);
    
    // THE ANNOUNCER SPEAKS ONLY OF CHANGES; A NEW OPENING STARTS IT AFRESH
    announcer.textContent = '';
    
    // THEIR FILES ARE THE THUMBNAILS', SO THEY LOAD NOW, AND QUICKLY
    slides.forEach(({ image }) => {
      image.loading = 'eager';
    });
    
    // EVERYTHING STARTS HIDDEN, SO NOTHING FLASHES BEFORE ITS ANIMATION BEGINS
    if (!reducedMotion) {
      [scrim, slide.image, ...chrome].forEach((element) => {
        element.style.opacity = '0';
      });
    }
    
    viewer.showModal();
    unlockPageScroll = lockPageScroll();
    window.addEventListener('resize', layOutAgain);
    closeButton.focus();
    
    // LAID OUT ONLY NOW THAT THE VIEWER IS OPEN; THE SIDE PHOTOS WAIT, A LITTLE INWARDS AND HIDDEN
    const restingPoses = posesAround(index, measureCarousel());
    
    const waitingPoses = new Map(
      [...restingPoses].map(([other, pose]) => [
        other,
        other === slide ? pose : { ...pose, x: pose.x - Math.sign(pose.x) * sidesEntranceShift, opacity: 0 },
      ]),
    );
    
    slides.forEach((other) => {
      if (other !== slide) hideCaption(other);
    });
    
    if (reducedMotion) {
      placeCarousel(restingPoses);
      return;
    }
    
    placeCarousel(waitingPoses);
    hideCaption(slide);
    
    animate(scrim, { opacity: [0, 1] }, { duration: 0.35, ease: softEase });
    
    whenDecoded(slide.image).then(() => {
      if (change !== changeNumber) return;
      
      if (band) {
        const place = restingPlace(slide);
        const start = thumbnailPose(place.image, trigger, thumbnailShape(slide.image, trigger), thumbnailZoom, band);
        
        // LAID OVER THE THUMBNAIL BEFORE ITS FIRST FRAME, THEN SHOWN
        const opening = flyImage(slide, place, start, restingPose(place, photoRadius, band), openingFlight);
        
        slide.image.style.opacity = '1';
        
        opening.finished.then(() => {
          if (flightAnimation === opening) endFlight();
        });
      } else {
        // NO THUMBNAIL TO GROW OUT OF: THE PHOTO DRIFTS IN FROM THE SIDE OF THE SCREEN ITS THUMBNAIL IS ON
        slide.image.style.transform = photoTransform(0, thumbnailSide(trigger) * driftDistance, driftScale);
        
        driftPhoto(slide, 0, 1, 1, driftIn, driftInFade).then(() => {
          if (change !== changeNumber) return;
          
          driftAnimations = [];
          slide.image.style.removeProperty('transform');
        });
      }
      
      // AS THE PHOTO SETTLES, THE SIDE PHOTOS COME IN, AND ITS CAPTION AND THE CONTROLS FOLLOW
      moveCarousel(restingPoses, sidesEntrance);
      revealCaption(slide, { ...captionEntrance, delay: openingCaptionDelay });
      
      animate(
        chrome,
        { opacity: [0, 1], transform: [moveY(captionDrop), moveY(0)] },
        { duration: 0.35, delay: stagger(0.05, { startDelay: openingControlsDelay }), ease: softEase },
      );
    });
  };
  
  const close = async () => {
    if (!viewer.open || isClosing) return;
    
    isClosing = true;
    changeNumber++;
    swipe = null;
    
    if (prefersReducedMotion()) {
      stopCarousel();
      await animate(viewer, { opacity: 0 }, reducedMotionExit).finished;
      viewer.close();
      return;
    }
    
    const slide = slides[currentIndex];
    const trigger = triggers[currentIndex];
    
    /*
      THE PHOTO IS HELD WHERE IT IS: MID-FLIGHT, MID-CHANGE OR UNDER A FINGER. CAUGHT MID-CHANGE, IT GOES ON TO THE MIDDLE AS IT
      WAS GOING, AT THE SAME SPEED, SO IT NEVER STOPS FOR A MOMENT BEFORE SETTING OFF AGAIN
    */
    const toMiddle = courseToMiddle(slide);
    
    stopCarousel();
    flightAnimation?.stop();
    stopDrift();
    
    // WHERE THE PHOTO LANDS: ITS PLACE IS MEASURED BEFORE ANYTHING OF THE CAROUSEL MOVES AGAIN
    const place = restingPlace(slide);
    const heldPose = slidePoses.get(slide) ?? middlePose;
    const band = thumbnailBand(trigger, pageCovers);
    const closingDuration = band ? flightEnd : driftEnd;
    
    /*
      ONE MOVEMENT OF THE CAROUSEL FOR THE WHOLE CLOSE, EACH SLIDE ON ITS OWN CLOCK: THE SIDE PHOTOS FADE AND SLIDE OUT TO THEIR
      SIDES WITH THE DETAILS; THE PHOTO, CAUGHT MID-CHANGE OR UNDER A FINGER, COMES BACK TO THE MIDDLE AS IT WAS GOING OR ON THE CLOCK
      OF ITS OWN EXIT
    */
    const onClock = ({ duration, delay = 0, ease }: Timing) => {
      const curve = cubicBezier(...ease);
      
      return (progress: number) => curve(clamp(0, 1, (progress * closingDuration - delay) / duration));
    };
    
    const sidesClock = onClock(sidesExit);
    const photoClock = onClock(band ? returnFlight : driftOut);
    const paths = new Map<Slide, SlidePath>();
    
    slides.forEach((other) => {
      const from = slidePoses.get(other) ?? heldPose;
      
      if (other === slide) {
        paths.set(
          other,
          toMiddle
            ? (progress) => toMiddle(progress * closingDuration)
            : (progress) => mixSlidePoses({ ...from, opacity: 1 }, middlePose, photoClock(progress)),
        );
      } else {
        const slidOut = { ...from, x: from.x + Math.sign(from.x) * sidesExitShift, opacity: 0 };
        
        paths.set(other, (progress) => mixSlidePoses(from, slidOut, sidesClock(progress)));
      }
    });
    
    // THE CONTROLS FIRST, THE LOWER ROW LEADING, AS THEY CAME IN LAST
    const exits = [
      animate(scrim, { opacity: 0 }, band ? scrimExit : scrimDriftExit).finished,
      animate(
        chrome,
        { opacity: 0, transform: moveY(captionDrop) },
        { duration: controlsExit.duration, delay: stagger(controlsExit.stagger, { from: 'last' }), ease: detailsEase },
      ).finished,
      sinkCaption(slide).finished,
    ];
    
    if (band) {
      /*
        THE THUMBNAIL OF THE PHOTO ON SHOW NEVER LEFT THE LIST: THE PHOTO LANDS ON IT. ITS SHAPE AND THE PAGE'S BAND ARE READ
        NOW, ONCE; ONLY THE THUMBNAIL'S BOX IS READ ON EVERY FRAME, IN CASE IT IS STILL MOVING INTO PLACE
      */
      const heldFlight = flight?.image === slide.image ? flight.pose : restingPose(place, photoRadius, band);
      const shape = thumbnailShape(slide.image, trigger);
      const landing = () => thumbnailPose(place.image, trigger, shape, 1, band);
      
      exits.push(
        flyImage(slide, place, heldFlight, landing, returnFlight).finished,
        animate(slide.image, { opacity: [currentLook(slide.image).opacity, 0] }, handover).finished,
      );
    } else {
      // NO THUMBNAIL TO LAND ON: THE PHOTO DRIFTS OUT TOWARDS THE SIDE OF THE SCREEN IT IS ON, FROM WHEREVER IT IS
      if (flight) {
        flightAnimation = null;
        flight.image.style.removeProperty('clip-path');
        flight = null;
      }
      
      exits.push(driftPhoto(slide, thumbnailSide(trigger) * driftDistance, driftScale, 0, driftOut, driftOutFade));
    }
    
    // AFTER THE FLIGHT STARTS, SO THE CAROUSEL LEAVES THE FLYING PHOTO'S CUT TO IT
    exits.push(moveCarousel(new Map(), { duration: closingDuration, ease: [0, 0, 1, 1] }, paths).finished);
    
    await Promise.all(exits);
    
    viewer.close();
  };
  
  const changePhoto = (step: Step) => {
    if (!viewer.open || isClosing || !hasSeveralPhotos) return;
    
    changeNumber++;
    
    const previous = currentIndex;
    const next = (previous + step + slides.length) % slides.length;
    const previousLean = lean;
    
    // A PHOTO STILL FLYING IN FROM ITS THUMBNAIL LANDS AT ONCE, WHERE THE CAROUSEL EXPECTS IT
    endFlight();
    slides[previous].image.style.removeProperty('opacity');
    
    lean = step === 1 ? -1 : 1;
    makeCurrent(next);
    announce(next);
    
    const layout = measureCarousel();
    const targets = posesAround(next, layout);
    
    slides.forEach((slide) => {
      if (slide !== slides[next] && slide !== slides[previous]) hideCaption(slide);
    });
    
    if (prefersReducedMotion()) {
      placeCarousel(targets);
      hideCaption(slides[previous]);
      showCaption(slides[next]);
      return;
    }
    
    sendCaptionAway(slides[previous], step);
    bringCaptionIn(slides[next], step);
    
    /*
      EVERY SLIDE MOVES ONE PLACE TOWARDS THE SIDE IT IS LEFT BEHIND. ONE THAT HAS TO GO ROUND THE CAROUSEL (FROM ONE SIDE TO THE
      OTHER, WITH ONLY A FEW PHOTOS) FIRST SLIDES OUT WHERE IT IS, THEN, AFTER A MOMENT HIDDEN, COMES IN FROM THE OTHER SIDE
    */
    const paths = new Map<Slide, SlidePath>();
    const [outEnd, inStart] = [0.35, 0.45];
    
    slides.forEach((slide, index) => {
      const to = targets.get(slide);
      
      if (!to) return;
      
      const from = slidePoses.get(slide) ?? to;
      const pitch = (layout.widths.get(slide) ?? 0) * sideScale + layout.gap;
      const goesRound = offsetFrom(next, index) !== offsetFrom(previous, index, previousLean) - step;
      const comesIn = { ...to, x: to.x + step * pitch, opacity: 0 };
      
      if (from.opacity === 0) {
        // HIDDEN UNTIL NOW: IT COMES IN FROM JUST BEYOND ITS PLACE, ON THE SIDE IT IS AHEAD ON
        paths.set(slide, (progress) => mixSlidePoses(comesIn, to, progress));
      } else if (goesRound) {
        const goesOut = { ...from, x: from.x - step * pitch, opacity: 0 };
        
        paths.set(slide, (progress) => {
          if (progress < outEnd) return mixSlidePoses(from, goesOut, progress / outEnd);
          if (progress < inStart) return comesIn;
          
          return mixSlidePoses(comesIn, to, (progress - inStart) / (1 - inStart));
        });
      }
    });
    
    moveCarousel(targets, carouselStep, paths);
  };
  
  const isInside = (box: DOMRect, x: number, y: number) => {
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };
  
  /*
    WHAT IS DRAWN AT A POINT, READ FROM WHERE THINGS ARE ON SCREEN RATHER THAN FROM THE ELEMENT UNDER IT: THE ROWS OF THE CONTROLS
    AND THE CAROUSEL'S WINDOW ARE WIDER THAN WHAT THEY SHOW, AND THE SIDE PHOTOS LET CLICKS THROUGH (THEY ARE INERT)
    A SIDE PHOTO COUNTS ONLY WHERE IT SHOWS: INSIDE THE CAROUSEL'S WINDOW AND NOT HIDDEN
  */
  const spotAt = (x: number, y: number, target: EventTarget | null): Spot => {
    if (target instanceof Element && target.closest('button')) return 'button';
    
    const { image, caption } = slides[currentIndex];
    
    if (isInside(image.getBoundingClientRect(), x, y) || isInside(caption.getBoundingClientRect(), x, y)) return 'photo';
    
    const stageBox = stage.getBoundingClientRect();
    
    for (const slide of slides) {
      const pose = slidePoses.get(slide);
      
      if (slide === slides[currentIndex] || !pose || pose.opacity === 0) continue;
      
      const box = slide.image.getBoundingClientRect();
      const shows = x >= Math.max(box.left, stageBox.left) && x <= Math.min(box.right, stageBox.right);
      
      if (shows && y >= box.top && y <= box.bottom) return pose.x > 0 ? 1 : -1;
    }
    
    return 'empty';
  };
  
  const handleViewerPointerDown = (event: PointerEvent) => {
    pressedSpot = event.isPrimary ? spotAt(event.clientX, event.clientY, event.target) : null;
  };
  
  // AN EMPTY SPOT CLOSES; A SIDE PHOTO COMES TO THE MIDDLE; THE PHOTO ON SHOW, ITS CAPTION AND THE BUTTONS ARE LEFT TO THEMSELVES
  const handleViewerClick = (event: MouseEvent) => {
    const startedOn = pressedSpot;
    
    pressedSpot = null;
    
    if (performance.now() - lastSwipeEnd < swipeClickDelay || isClosing) return;
    
    const spot = spotAt(event.clientX, event.clientY, event.target);
    
    if (spot !== startedOn) return;
    
    if (spot === 'empty') {
      close();
    } else if (spot === 1 || spot === -1) {
      changePhoto(spot);
    }
  };
  
  // HOWEVER IT CLOSED, THE PAGE IS UNLOCKED AND FOCUS GOES BACK TO THE PHOTO BUTTON
  const handleViewerClose = () => {
    resetViewer();
    window.removeEventListener('resize', layOutAgain);
    unlockPageScroll?.();
    unlockPageScroll = null;
    isClosing = false;
    
    openedFrom?.focus({ preventScroll: true });
  };
  
  const handleViewerKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      changePhoto(event.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    
    // TAB GOES ROUND THE VIEWER'S OWN BUTTONS INSTEAD OF LEAVING FOR THE BROWSER'S CONTROLS
    if (event.key !== 'Tab') return;
    
    const firstButton = buttons[0];
    const lastButton = buttons[buttons.length - 1];
    
    if (event.shiftKey && document.activeElement === firstButton) {
      event.preventDefault();
      lastButton.focus();
    } else if (!event.shiftKey && document.activeElement === lastButton) {
      event.preventDefault();
      firstButton.focus();
    }
  };
  
  /*
    SWIPE ON TOUCH SCREENS, ANYWHERE IN THE VIEWER BUT ON A BUTTON: THE WHOLE CAROUSEL FOLLOWS THE FINGER SIDEWAYS, AND ON RELEASE
    IT EITHER MOVES ONE PHOTO (PAST `swipeDistance`) OR SETTLES BACK. A MOSTLY VERTICAL DRAG IS IGNORED
  */
  const startSwipe = (event: PointerEvent) => {
    const startsOnButton = event.target instanceof Element && event.target.closest('button') !== null;
    
    if (event.pointerType === 'mouse' || !event.isPrimary || !hasSeveralPhotos || startsOnButton || isClosing) return;
    
    swipe = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      isHorizontal: null,
      starts: new Map(),
      layout: null,
      offset: 0,
    };
  };
  
  const moveSwipe = (event: PointerEvent) => {
    if (!swipe || event.pointerId !== swipe.pointerId) return;
    
    const offsetX = event.clientX - swipe.startX;
    const offsetY = event.clientY - swipe.startY;
    
    if (swipe.isHorizontal === null) {
      if (Math.hypot(offsetX, offsetY) < swipeSlop) return;
      
      swipe.isHorizontal = Math.abs(offsetX) > Math.abs(offsetY);
      
      if (!swipe.isHorizontal) {
        swipe = null;
        return;
      }
      
      frame.setPointerCapture(event.pointerId);
      
      // THE FINGER TAKES THE CAROUSEL FROM WHEREVER IT WAS MOVING, AND A FLYING PHOTO LANDS AT ONCE
      stopCarousel();
      endFlight();
      slides[currentIndex].image.style.removeProperty('opacity');
      swipe.starts = new Map(slidePoses);
      swipe.layout = measureCarousel();
      swipe.startX = event.clientX;
    }
    
    const { starts, layout } = swipe;
    const offset = event.clientX - swipe.startX;
    
    if (!layout) return;
    
    swipe.offset = offset;
    starts.forEach((start, slide) => drawSlide(slide, { ...start, x: start.x + offset }, layout));
  };
  
  const endSwipe = (event: PointerEvent) => {
    if (!swipe || event.pointerId !== swipe.pointerId) return;
    
    const { isHorizontal, offset } = swipe;
    
    swipe = null;
    
    if (!isHorizontal || isClosing) return;
    
    lastSwipeEnd = performance.now();
    
    const changeDistance = Math.min(swipeDistance, slides[currentIndex].element.offsetWidth / 5);
    
    if (event.type === 'pointerup' && Math.abs(offset) > changeDistance) {
      changePhoto(offset < 0 ? 1 : -1);
      return;
    }
    
    // NOT FAR ENOUGH: THE CAROUSEL SETTLES BACK
    const targets = posesAround(currentIndex, measureCarousel());
    
    if (prefersReducedMotion()) {
      placeCarousel(targets);
    } else {
      moveCarousel(targets, carouselSettle);
    }
  };
  
  triggers.forEach((trigger, index) => {
    trigger.addEventListener('click', () => open(index, trigger));
  });
  
  closeButton.addEventListener('click', close);
  previousButton?.addEventListener('click', () => changePhoto(-1));
  nextButton?.addEventListener('click', () => changePhoto(1));
  
  // ESCAPE CLOSES WITH THE SAME ANIMATION AS THE CLOSE BUTTON
  viewer.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  
  viewer.addEventListener('pointerdown', handleViewerPointerDown);
  viewer.addEventListener('click', handleViewerClick);
  viewer.addEventListener('close', handleViewerClose);
  viewer.addEventListener('keydown', handleViewerKeyDown);
  
  frame.addEventListener('pointerdown', startSwipe);
  frame.addEventListener('pointermove', moveSwipe);
  frame.addEventListener('pointerup', endSwipe);
  frame.addEventListener('pointercancel', endSwipe);
};
