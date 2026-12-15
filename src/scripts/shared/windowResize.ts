// CALLS `callback` AT MOST ONCE PER FRAME WHILE THE WINDOW IS BEING RESIZED
export const onWindowResize = (callback: () => void) => {
  let isScheduled = false;
  
  window.addEventListener('resize', () => {
    if (isScheduled) return;
    
    isScheduled = true;
    
    requestAnimationFrame(() => {
      isScheduled = false;
      callback();
    });
  });
};
