import { animate, stagger } from 'motion';
import { fadeInPhotoOnLoad, prefersReducedMotion, softEase } from './shared/motion';

/*
  THE HERO TEXT RISES A FEW PIXELS, ONE BLOCK AFTER ANOTHER IN THE ORDER OF THE PAGE (PLACE, TITLE, DESCRIPTION, HOURS, BUTTONS),
  WHILE THE PHOTO FADES IN FROM A BARELY SMALLER SIZE
  AND THE GREEN FRAME BEHIND IT TURNS FROM STRAIGHT TO ITS TILT
  THE 404 PAGE PLAYS IT TOO: ITS MESSAGE RISES THE SAME WAY, AND ITS «404» CARD ENTERS AS THE PHOTO (IT HAS NO <img>)
  
  THE PHOTO AND ITS FRAME ALWAYS KEEP THE SAME CLOCK: THE PHOTO STARTS `photoDelay` IN, AND THE FRAME TURNS `photoDelay`
  AFTER IT. THE TEXT STARTS AT ONCE, SO IT LEADS AND THE PHOTO FOLLOWS; WHERE THE PHOTO SITS WHOLE ABOVE THE TEXT (THE 404
  CARD ON PHONES), THE TEXT WAITS FOR IT INSTEAD, SO THE INTRO STILL RUNS DOWN THE SCREEN
*/

// IN SECONDS
const photoDelay = 0.15;

export const playHeroIntro = () => {
  const root = document.documentElement;
  
  // ON A SLOW CONNECTION THE SAFETY NET IN `BaseLayout.astro` MAY HAVE SHOWN THE HERO ALREADY, AND PLAYING THE INTRO WOULD MAKE IT BLINK
  if (prefersReducedMotion() || !root.classList.contains('motion-ready')) {
    root.classList.remove('motion-ready');
    return;
  }
  
  const textBlocks = document.querySelectorAll('[data-intro]:not([data-intro-photo])');
  const heroPhoto = document.querySelector('[data-intro-photo]');
  
  const isPhotoAbove =
    heroPhoto !== null &&
    textBlocks.length > 0 &&
    heroPhoto.getBoundingClientRect().bottom <= textBlocks[0].getBoundingClientRect().top;
  
  animate(
    textBlocks,
    { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0)'] },
    { duration: 0.6, delay: stagger(0.08, { startDelay: isPhotoAbove ? 2 * photoDelay : 0 }), ease: softEase },
  );
  
  if (!heroPhoto) return;
  
  animate(
    heroPhoto,
    { opacity: [0, 1], transform: ['scale(0.98)', 'scale(1)'] },
    { duration: 0.8, delay: photoDelay, ease: softEase },
  );
  
  // THE PHOTO IS PRELOADED AND USUALLY HERE ALREADY; IF NOT, THE FRAME APPEARS ON TIME AND THE PICTURE FADES IN AS SOON AS IT ARRIVES
  const heroImage = heroPhoto.querySelector('img');
  
  if (heroImage) fadeInPhotoOnLoad(heroImage);
  
  /*
    MOTION DOES NOT REACH PSEUDO-ELEMENTS, SO THE GREEN FRAME (THE PHOTO'S ::before) TURNS WITH THE BROWSER'S OWN ANIMATIONS
    ITS TILT LIVES IN CSS, SO IT IS READ HERE AND THE ANIMATION ONLY ADDS THE STRAIGHT START; ONCE IT ENDS, CSS HOLDS THE SAME TILT
  */
  const backdropTilt = getComputedStyle(heroPhoto, '::before').rotate;
  
  heroPhoto.animate(
    { rotate: ['0deg', backdropTilt] },
    {
      pseudoElement: '::before',
      duration: 900,
      delay: 2 * photoDelay * 1000,
      easing: `cubic-bezier(${softEase.join(', ')})`,
      fill: 'backwards',
    },
  );
};
