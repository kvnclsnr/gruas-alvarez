import { animate } from 'motion';

// SHARED MOTION SETTINGS FOR EVERY ANIMATED SCRIPT OF THE PAGE

// THE FOUR CONTROL POINTS OF A CSS CUBIC-BEZIER CURVE
export type CubicBezier = readonly [number, number, number, number];

// SAME CURVE AS THE CSS `--ease-out-soft` (TAILWIND CLASS `ease-out-soft`)
export const softEase: CubicBezier = [0.22, 1, 0.36, 1];

// STRONGER EASE-OUT, USED TO OPEN AND CLOSE THE QUESTIONS AND FOR THE PHOTO VIEWER'S OPENING FLIGHT
export const easeOutExpo: CubicBezier = [0.16, 1, 0.3, 1];

export const prefersReducedMotion = (): boolean => {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

// HIDES A PHOTO THAT IS STILL LOADING AND FADES IT IN ONCE IT ARRIVES, SO IT NEVER POPS IN
export const fadeInPhotoOnLoad = (image: HTMLImageElement) => {
  if (image.complete) return;
  
  image.style.opacity = '0';
  
  image.addEventListener(
    'load',
    () => {
      animate(image, { opacity: [0, 1] }, { duration: 0.45, ease: softEase }).finished.then(() => {
        image.style.removeProperty('opacity');
      });
    },
    { once: true },
  );
  
  // A BROKEN IMAGE SHOWS ITS SPACE AT ONCE
  image.addEventListener('error', () => image.style.removeProperty('opacity'), { once: true });
};
