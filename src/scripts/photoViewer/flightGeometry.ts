/*
  WHERE THE PHOTO VIEWER'S PHOTO IS DRAWN WHILE IT FLIES BETWEEN ITS THUMBNAIL IN THE LIST AND ITS PLACE IN THE VIEWER
  (`photoViewer.ts`). ONLY GEOMETRY: NO STATE, NO ANIMATION
  
  THE FLYING PHOTO IS THE VIEWER'S OWN IMAGE, MOVED AND SCALED FROM ITS PLACE AND CUT WITH A CLIP-PATH: OVER ITS THUMBNAIL IT
  SHOWS JUST WHAT THE THUMBNAIL SHOWS, WITH ITS CORNERS AND WITHOUT A BORDER OF ITS OWN. IT IS ALSO KEPT TO A BAND OF THE
  SCREEN: THE VIEWER IS ABOVE THE STICKY HEADER AND THE MOBILE CONTACT BAR, BUT A THUMBNAIL IS UNDER THEM, SO NEAR ITS
  THUMBNAIL THE PHOTO IS CUT WHERE THEY BEGIN, AS IF IT WENT UNDER THEM
*/

// THE BAND OF THE SCREEN A FLYING PHOTO CAN SHOW IN: TOP AND BOTTOM, IN PIXELS FROM THE TOP
export interface Band {
  top: number;
  bottom: number;
}

/*
  WHERE THE PHOTO IS WHILE IT FLIES: ITS MOVE AND SCALE FROM ITS PLACE, HOW MUCH IS CUT FROM EACH SIDE (`insetX` AND `insetY`,
  IN THE PHOTO'S OWN PIXELS), ITS CORNER RADIUS AS IT LOOKS ON SCREEN, AND ITS BAND
*/
export interface FlightPose extends Band {
  x: number;
  y: number;
  scale: number;
  insetX: number;
  insetY: number;
  radius: number;
}

// A PHOTO'S BOX IN ITS PLACE, AND THE VERTICAL CENTER OF ITS SLIDE, WITHOUT ANY MOVE
export interface RestingPlace {
  image: DOMRect;
  slideCenterY: number;
}

/*
  READ ONCE PER FLIGHT: HOW MUCH OF THE PHOTO'S EDGE TO CUT (ITS BORDER AND HALF A PIXEL MORE, SO NOT EVEN ITS ANTIALIASED EDGE
  SHOWS) AND THE RADIUS OF THE THUMBNAIL FRAME'S INNER CORNERS
*/
export interface ThumbnailShape {
  border: number;
  radius: number;
}

// A THUMBNAIL THAT SHOWS LESS THAN THIS, IN PIXELS, BESIDE THE HEADER OR THE BAR MAKES THE PHOTO FADE INSTEAD OF FLYING
const minVisibleThumbnail = 12;

export const photoTransform = (x: number, y: number, scale: number) => {
  return `translate(${x}px, ${y}px) scale(${scale})`;
};

export const mixNumbers = (from: number, to: number, progress: number) => {
  return from + (to - from) * progress;
};

export const mixFlightPoses = (from: FlightPose, to: FlightPose, progress: number): FlightPose => {
  const mix = (key: keyof FlightPose) => mixNumbers(from[key], to[key], progress);
  
  return {
    x: mix('x'),
    y: mix('y'),
    scale: mix('scale'),
    insetX: mix('insetX'),
    insetY: mix('insetY'),
    radius: mix('radius'),
    top: mix('top'),
    bottom: mix('bottom'),
  };
};

/*
  DRAWS THE FLYING PHOTO. THE CORNER RADIUS IS CUT AT ITS SIZE BEFORE SCALING, SO IT ALWAYS LOOKS `radius` ON SCREEN. WHERE THE
  PHOTO PASSES THE TOP OR BOTTOM OF ITS BAND IT IS CUT STRAIGHT, AND ITS CORNERS THERE ROUND ONLY AS MUCH OF THEM AS IS LEFT
  
  WHERE IT IS ON SCREEN IS WORKED OUT FROM ITS PLACE AND THE SCALE OF ITS SLIDE (A PHOTO CAUGHT MID-CHANGE IS SCALED WITH THE
  CAROUSEL TOO), NOT MEASURED, SO NOTHING MAKES THE BROWSER LAY THE PAGE OUT AGAIN IN THE MIDDLE OF A FRAME
*/
export const applyFlightPose = (image: HTMLImageElement, pose: FlightPose, place: RestingPlace, slideScale: number) => {
  image.style.transform = photoTransform(pose.x, pose.y, pose.scale);
  
  const scale = pose.scale * slideScale;
  const imageCenterY = place.image.top + place.image.height / 2;
  const centerY = place.slideCenterY + (imageCenterY - place.slideCenterY + pose.y) * slideScale;
  const halfHeight = (place.image.height / 2) * scale;
  const radius = pose.radius / pose.scale;
  const cutTop = Math.max(0, (pose.top - (centerY - halfHeight)) / scale - pose.insetY);
  const cutBottom = Math.max(0, (centerY + halfHeight - pose.bottom) / scale - pose.insetY);
  const topRadius = Math.max(0, radius - cutTop);
  const bottomRadius = Math.max(0, radius - cutBottom);
  
  image.style.clipPath =
    `inset(${pose.insetY + cutTop}px ${pose.insetX}px ${pose.insetY + cutBottom}px ` +
    `round ${topRadius}px ${topRadius}px ${bottomRadius}px ${bottomRadius}px)`;
};

// THE BAND OF THE SCREEN WHERE THE PAGE ITSELF SHOWS: BELOW THE STICKY HEADER AND ABOVE THE MOBILE CONTACT BAR (WHEN IT IS UP)
export const pageBand = (covers: HTMLElement[]): Band => {
  let top = 0;
  let bottom = window.innerHeight;
  
  covers.forEach((cover) => {
    const box = cover.getBoundingClientRect();
    
    if (box.height === 0 || box.top >= window.innerHeight || box.bottom <= 0) return;
    
    if (box.top <= 0) {
      top = Math.max(top, box.bottom);
    } else {
      bottom = Math.min(bottom, box.top);
    }
  });
  
  return { top, bottom };
};

// THE PAGE'S BAND, IF THE THUMBNAIL SHOWS ENOUGH OF ITSELF THERE TO FLY TO OR FROM; NULL OTHERWISE
export const thumbnailBand = (trigger: HTMLElement, covers: HTMLElement[]): Band | null => {
  const band = pageBand(covers);
  const box = trigger.getBoundingClientRect();
  const visibleHeight = box.width > 0 ? Math.min(box.bottom, band.bottom) - Math.max(box.top, band.top) : 0;
  
  return visibleHeight >= minVisibleThumbnail ? band : null;
};

/*
  A PHOTO IN ITS PLACE IN THE VIEWER. ITS BAND IS THE PAGE'S, WIDENED ONLY AS FAR AS THE PHOTO REACHES OVER THE HEADER OR THE BAR
  THERE (ON A SHORT SCREEN), SO A FLIGHT NEVER SHOWS IT OVER THEM ANY MORE THAN ITS PLACE IN THE VIEWER DOES
*/
export const restingPose = (place: RestingPlace, radius: number, band: Band): FlightPose => {
  return {
    x: 0,
    y: 0,
    scale: 1,
    insetX: 0,
    insetY: 0,
    radius,
    top: Math.min(band.top, place.image.top),
    bottom: Math.max(band.bottom, place.image.bottom),
  };
};

export const thumbnailShape = (image: HTMLImageElement, trigger: HTMLElement): ThumbnailShape => {
  const frame = getComputedStyle(trigger.parentElement ?? trigger);
  
  return {
    border: (parseFloat(getComputedStyle(image).borderTopWidth) || 0) + 0.5,
    radius: Math.max(0, parseFloat(frame.borderTopLeftRadius) - parseFloat(frame.borderTopWidth)),
  };
};

/*
  THE POSE THAT LAYS THE PHOTO EXACTLY OVER ITS THUMBNAIL, FROM `place` (THE PHOTO'S BOX IN THE VIEWER, WITHOUT ANY MOVE)
  THE THUMBNAIL'S PHOTO COVERS THE INSIDE OF ITS FRAME AND IS CUT BY THE FRAME'S INNER CORNERS; THE FLYING PHOTO DOES THE SAME:
  THE PART INSIDE ITS BORDER COVERS THAT SPACE, AND THE REST, BORDER INCLUDED, IS CUT AWAY
  `zoom` IS THE SCALE THE THUMBNAIL'S PHOTO HAS AT THAT MOMENT (IT GROWS A LITTLE ON HOVER)
*/
export const thumbnailPose = (
  place: DOMRect,
  trigger: HTMLElement,
  { border, radius }: ThumbnailShape,
  zoom: number,
  band: Band,
): FlightPose => {
  const target = trigger.getBoundingClientRect();
  const scale = Math.max(target.width / (place.width - 2 * border), target.height / (place.height - 2 * border)) * zoom;
  
  return {
    x: target.left + target.width / 2 - (place.left + place.width / 2),
    y: target.top + target.height / 2 - (place.top + place.height / 2),
    scale,
    insetX: (place.width - target.width / scale) / 2,
    insetY: (place.height - target.height / scale) / 2,
    radius,
    ...band,
  };
};
