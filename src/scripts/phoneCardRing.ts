import { prefersReducedMotion } from './shared/motion';

/*
  RINGS THE HERO PHONE CARD'S ICON ONCE (`HeroPhoneCard.astro` PLAYS THE RING WHILE THE CARD CARRIES `data-ringing`):
  WHEN A MOUSE OR A PEN THAT HOVERS COMES OVER IT, AND WHEN A FINGER TOUCHES IT
  THE RING RUNS TO ITS END EVEN IF THE POINTER LEAVES, AND A NEW ONE WAITS UNTIL IT HAS ENDED, SO THE ICON NEVER JUMPS
*/
export const setupPhoneCardRing = () => {
  document.querySelectorAll<HTMLElement>('[data-phone-card]').forEach((card) => {
    const ring = () => {
      if (prefersReducedMotion() || card.hasAttribute('data-ringing')) return;

      card.dataset.ringing = '';
    };

    const stopRinging = () => {
      delete card.dataset.ringing;
    };

    card.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') ring();
    });

    card.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch') ring();
    });

    card.addEventListener('animationend', stopRinging);
    card.addEventListener('animationcancel', stopRinging);
  });
};
