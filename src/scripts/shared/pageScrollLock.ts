// KEYS THAT SCROLL THE PAGE
export const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/*
  WHILE A PANEL COVERS THE PAGE (THE MOBILE MENU, THE PHOTO VIEWER) THE PAGE BEHIND IT KEEPS STILL: THE WHEEL, A ONE-FINGER DRAG
  AND THE SCROLLING KEYS MAY ONLY SCROLL THE PANEL'S OWN SCROLLABLE AREA, IF IT HAS ONE
  PINCH AND CTRL + WHEEL ZOOM STILL WORK, AND SPACE STILL PRESSES A FOCUSED BUTTON
  
  THE PAGE'S OVERFLOW IS NOT CHANGED: `overflow: hidden` WOULD RESTART A SMOOTH SCROLL ALREADY RUNNING (SUCH AS THE ONE A MENU
  LINK STARTS) FROM A STANDSTILL, WHILE THIS WAY THE PAGE KEEPS ITS SCROLL POSITION WITHOUT ANY JUMP
  
  RETURNS THE FUNCTION THAT UNLOCKS THE PAGE
*/
export const lockPageScroll = (scrollableArea: HTMLElement | null = null): (() => void) => {
  const scrollsArea = (target: EventTarget | null) => {
    return (
      scrollableArea !== null &&
      target instanceof Node &&
      scrollableArea.contains(target) &&
      scrollableArea.scrollHeight > scrollableArea.clientHeight
    );
  };
  
  const handleWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !scrollsArea(event.target)) event.preventDefault();
  };
  
  const handleTouchMove = (event: TouchEvent) => {
    if (event.touches.length === 1 && !scrollsArea(event.target)) event.preventDefault();
  };
  
  const handleKeyDown = (event: KeyboardEvent) => {
    const pressesButton = event.key === ' ' && event.target instanceof Element && event.target.closest('button') !== null;
    
    if (scrollKeys.has(event.key) && !pressesButton && !scrollsArea(event.target)) {
      event.preventDefault();
    }
  };
  
  document.addEventListener('wheel', handleWheel, { passive: false });
  document.addEventListener('touchmove', handleTouchMove, { passive: false });
  document.addEventListener('keydown', handleKeyDown);
  
  return () => {
    document.removeEventListener('wheel', handleWheel);
    document.removeEventListener('touchmove', handleTouchMove);
    document.removeEventListener('keydown', handleKeyDown);
  };
};
