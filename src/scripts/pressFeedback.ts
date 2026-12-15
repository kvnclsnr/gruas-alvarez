/*
  MARKS THE LINK, BUTTON OR QUESTION BEING PRESSED WITH `data-pressed`, WHICH THE STYLES READ (THE `pressed` VARIANT AND
  `.pressable` IN `styles/global.css`), SO EVERY CONTROL ANSWERS A PRESS THE SAME WAY WITH THE MOUSE, ON A PHONE AND WITH THE KEYBOARD

  - MOUSE: PRESSED FROM THE BUTTON GOING DOWN UNTIL IT COMES UP, LIKE `:active`
  - TOUCH: A FINGER THAT RESTS ON A CONTROL PRESSES IT AFTER A MOMENT (`touchPressDelay`), AND ONE THAT STARTS TO MOVE OR THAT
    THE BROWSER TAKES OVER TO SCROLL NEVER DOES, SO SCROLLING OVER THE BUTTONS DOES NOT MAKE THEM FLICKER. A QUICK TAP, LIFTED
    BEFORE THAT MOMENT, IS PRESSED WHEN IT LIFTS; EITHER WAY A TOUCH PRESS LASTS AT LEAST `minimumTouchPress`, SO IT CAN BE SEEN
    (THE BROWSER'S OWN `:active` IS TOO BRIEF ON A TAP, OR MISSING), AND THEN LETS GO: NOTHING STAYS MARKED AFTER A TAP
  - KEYBOARD: SPACE PRESSES A BUTTON OR A QUESTION WHILE HELD; ENTER PRESSES THE FOCUSED CONTROL FOR A MOMENT
*/

const pressTargetSelector = 'a[href], button, summary';

// IN MILLISECONDS
const touchPressDelay = 50;
const minimumTouchPress = 140;
const keyboardPress = 140;

// HOW FAR, IN PIXELS, A FINGER CAN MOVE BEFORE THE TOUCH COUNTS AS A SCROLL OR A SWIPE AND NOT AS A PRESS
const touchSlop = 8;

interface PointerPress {
  element: HTMLElement;
  pointerId: number;
  isTouch: boolean;
  startX: number;
  startY: number;
  pressedAt: number | null;
  pressTimer: number | undefined;
}

// AT MOST ONE PRESS BY POINTER AT A TIME, AND ITS PENDING RELEASE
let pointerPress: PointerPress | null = null;
let pendingRelease: { element: HTMLElement; timer: number } | null = null;

const findPressTarget = (target: EventTarget | null): HTMLElement | null => {
  const element = target instanceof Element ? target.closest<HTMLElement>(pressTargetSelector) : null;

  if (!element || (element instanceof HTMLButtonElement && element.disabled)) return null;

  return element;
};

const markPressed = (element: HTMLElement) => {
  element.dataset.pressed = '';
};

const unmarkPressed = (element: HTMLElement) => {
  delete element.dataset.pressed;
};

// A RELEASE STILL WAITING ENDS NOW, SO A NEW PRESS NEVER LEAVES AN OLDER ONE BEHIND
const flushPendingRelease = () => {
  if (!pendingRelease) return;

  clearTimeout(pendingRelease.timer);
  unmarkPressed(pendingRelease.element);
  pendingRelease = null;
};

const releaseAfter = (element: HTMLElement, delay: number) => {
  flushPendingRelease();

  if (delay <= 0) {
    unmarkPressed(element);
    return;
  }

  pendingRelease = {
    element,
    timer: window.setTimeout(() => {
      pendingRelease = null;
      unmarkPressed(element);
    }, delay),
  };
};

// THE POINTER PRESS ENDS AT ONCE, WITHOUT ITS MINIMUM: IT TURNED INTO A SCROLL, A DRAG, OR THE WINDOW LOST FOCUS
const cancelPointerPress = () => {
  if (!pointerPress) return;

  clearTimeout(pointerPress.pressTimer);
  unmarkPressed(pointerPress.element);
  pointerPress = null;
};

const handlePointerDown = (event: PointerEvent) => {
  if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;

  const element = findPressTarget(event.target);

  cancelPointerPress();

  if (!element) return;

  flushPendingRelease();

  const press: PointerPress = {
    element,
    pointerId: event.pointerId,
    isTouch: event.pointerType !== 'mouse',
    startX: event.clientX,
    startY: event.clientY,
    pressedAt: null,
    pressTimer: undefined,
  };

  const pressNow = () => {
    press.pressedAt = performance.now();
    markPressed(element);
  };

  pointerPress = press;

  if (press.isTouch) {
    press.pressTimer = window.setTimeout(pressNow, touchPressDelay);
  } else {
    pressNow();
  }
};

const handlePointerMove = (event: PointerEvent) => {
  if (!pointerPress?.isTouch || event.pointerId !== pointerPress.pointerId) return;

  const distance = Math.hypot(event.clientX - pointerPress.startX, event.clientY - pointerPress.startY);

  if (distance > touchSlop) cancelPointerPress();
};

const handlePointerUp = (event: PointerEvent) => {
  if (!pointerPress || event.pointerId !== pointerPress.pointerId) return;

  const { element, isTouch, pressTimer } = pointerPress;
  let { pressedAt } = pointerPress;

  clearTimeout(pressTimer);
  pointerPress = null;

  if (!isTouch) {
    unmarkPressed(element);
    return;
  }

  // A QUICK TAP: PRESSED NOW, AS IT LIFTS
  if (pressedAt === null) {
    pressedAt = performance.now();
    markPressed(element);
  }

  releaseAfter(element, minimumTouchPress - (performance.now() - pressedAt));
};

const handlePointerCancel = (event: PointerEvent) => {
  if (pointerPress && event.pointerId === pointerPress.pointerId) cancelPointerPress();
};

// SPACE ACTS ON BUTTONS AND QUESTIONS (NOT ON LINKS); ENTER ON ALL OF THEM
const handleKeyDown = (event: KeyboardEvent) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;

  const element = findPressTarget(event.target);

  if (!element || element !== event.target) return;

  if (event.key === 'Enter') {
    flushPendingRelease();
    markPressed(element);
    releaseAfter(element, keyboardPress);
  } else if (event.key === ' ' && !(element instanceof HTMLAnchorElement)) {
    flushPendingRelease();
    markPressed(element);
  }
};

const handleKeyUp = (event: KeyboardEvent) => {
  if (event.key !== ' ') return;

  const element = findPressTarget(event.target);

  if (element && element !== pendingRelease?.element) unmarkPressed(element);
};

// A KEY HELD WHILE FOCUS MOVES AWAY (OR THE WINDOW GOES TO THE BACKGROUND) WOULD OTHERWISE STAY PRESSED
const handleFocusOut = (event: FocusEvent) => {
  const element = findPressTarget(event.target);

  if (element && element !== pointerPress?.element && element !== pendingRelease?.element) unmarkPressed(element);
};

// LISTENS IN THE CAPTURE PHASE, SO NO SCRIPT THAT STOPS AN EVENT (THE PHOTO VIEWER'S SWIPE) CAN LEAVE A CONTROL PRESSED
export const setupPressFeedback = () => {
  const listening = { capture: true, passive: true };

  document.addEventListener('pointerdown', handlePointerDown, listening);
  document.addEventListener('pointermove', handlePointerMove, listening);
  document.addEventListener('pointerup', handlePointerUp, listening);
  document.addEventListener('pointercancel', handlePointerCancel, listening);
  document.addEventListener('dragstart', cancelPointerPress, listening);
  document.addEventListener('keydown', handleKeyDown, listening);
  document.addEventListener('keyup', handleKeyUp, listening);
  document.addEventListener('focusout', handleFocusOut, listening);
  window.addEventListener('blur', cancelPointerPress);
};
