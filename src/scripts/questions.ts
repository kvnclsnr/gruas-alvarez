import { animate, type AnimationPlaybackControls } from 'motion';
import { easeOutExpo, prefersReducedMotion } from './shared/motion';

const openDuration = 0.45;
const closeDuration = 0.35;

/*
  SMOOTHLY OPENS AND CLOSES EACH QUESTION INSTEAD OF JUMPING
  
  THE ANSWER'S HEIGHT AND OPACITY AND THE CHEVRON'S TURN FOLLOW ONE SHARED PROGRESS (0 CLOSED, 1 OPEN), SO THE CHEVRON STARTS
  TURNING WITH THE PANEL AND BOTH END TOGETHER. A NEW CLICK WHILE IT MOVES CONTINUES FROM WHERE BOTH ARE, TOWARDS THE NEW STATE
  
  THE NATIVE <details> KEEPS THE STATE FOR KEYBOARD AND SCREEN READERS: IT OPENS AS SOON AS THE ANSWER STARTS TO OPEN,
  AND CLOSES ONCE THE ANSWER HAS FINISHED CLOSING
*/
const setupQuestion = (question: HTMLDetailsElement) => {
  const summary = question.querySelector('summary');
  const answer = question.querySelector<HTMLElement>('[data-question-answer]');
  const chevron = question.querySelector<SVGElement>('[data-question-chevron]');
  
  if (!summary || !answer || !chevron) return;
  
  let progress = question.open ? 1 : 0;
  let isOpening = question.open;
  let animation: AnimationPlaybackControls | null = null;
  
  const render = (answerHeight: number) => {
    answer.style.height = `${progress * answerHeight}px`;
    answer.style.opacity = String(progress);
    chevron.style.rotate = `${progress * 180}deg`;
  };
  
  // BACK TO THE CSS OF THE CURRENT STATE (`group-open` TURNS THE CHEVRON)
  const clearStyles = () => {
    answer.style.removeProperty('height');
    answer.style.removeProperty('overflow');
    answer.style.removeProperty('opacity');
    chevron.style.removeProperty('rotate');
  };
  
  summary.addEventListener('click', (event) => {
    if (prefersReducedMotion()) return;
    
    event.preventDefault();
    
    isOpening = !isOpening;
    animation?.stop();
    
    if (isOpening) question.open = true;
    
    // FULL HEIGHT OF THE ANSWER, WHATEVER PART OF IT SHOWS NOW
    const answerHeight = answer.scrollHeight;
    
    answer.style.overflow = 'hidden';
    render(answerHeight);
    
    const target = isOpening ? 1 : 0;
    
    animation = animate(progress, target, {
      duration: isOpening ? openDuration : closeDuration,
      ease: easeOutExpo,
      onUpdate: (latest) => {
        progress = latest;
        render(answerHeight);
      },
      onComplete: () => {
        progress = target;
        animation = null;
        
        if (!isOpening) question.open = false;
        
        clearStyles();
      },
    });
  });
  
  // OPENED OR CLOSED SOME OTHER WAY (FIND IN PAGE): FOLLOW IT AT ONCE
  question.addEventListener('toggle', () => {
    if (animation) return;
    
    isOpening = question.open;
    progress = question.open ? 1 : 0;
  });
};

export const setupQuestions = () => {
  document.querySelectorAll<HTMLDetailsElement>('[data-question]').forEach(setupQuestion);
};
