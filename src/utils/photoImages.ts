/*
  HOW ASTRO TURNS EACH PHOTO OF `src/assets/photos/` INTO THE FILES THE PAGE SERVES
  
  EVERY PHOTO GETS WEBP COPIES AT THESE WIDTHS, AND ONE AT ITS OWN WIDTH; NONE IS EVER LARGER THAN THE ORIGINAL
  (ASTRO DROPS THE WIDTHS ABOVE IT). THE SAME LADDER FOR EVERY USE LETS A THUMBNAIL AND ITS ENLARGED VIEW SHARE FILES
  THE BROWSER PICKS ONE COPY FROM `sizes`, THE WIDTH THE PHOTO TAKES ON SCREEN, AND THE SCREEN'S PIXEL DENSITY
*/
export const photoImageOptions = {
  widths: [320, 480, 640, 800, 960, 1280, 1600],
  quality: 80,
};

/*
  THE WIDTH EACH PHOTO TAKES ON SCREEN, MATCHING THE LAYOUT OF ITS COMPONENT (A LITTLE OVER, NEVER UNDER)
  - FRAMED PHOTOS (HERO, "CÓMO PEDIR UNA GRÚA"): THE PAGE WIDTH ON PHONES AND TABLETS; FROM 64REM, A COLUMN WHOSE 4:3 FRAME
    CROPS THE 16:9 PHOTO (`object-cover`), SO THE PHOTO ITSELF IS DRAWN 4/3 AS WIDE AS THE FRAME (UP TO 784 AND 756 PX)
  - CARGO THUMBNAILS: HALF THE PAGE ON PHONES, A QUARTER FROM 48REM, NEVER WIDER THAN 284 PX
*/
export const photoSizes = {
  hero: '(min-width: 64rem) min(49rem, 62vw), calc(100vw - 2.5rem)',
  process: '(min-width: 64rem) min(47.25rem, 60vw), calc(100vw - 2.5rem)',
  cargoThumbnail: '(min-width: 48rem) min(18rem, 23vw), calc(50vw - 1.5rem)',
};

/*
  THE PHOTO VIEWER SHOWS A PHOTO AS LARGE AS THE SCREEN LETS IT KEEP ITS PROPORTIONS (SEE `CargoPhotoViewer.astro`):
  WITHIN THE WIDTH LEFT BY THE PEEKS AND GAPS, THE HEIGHT LEFT BY THE PADDING AND THE CONTROLS, AND 68REM
*/
export const getViewerPhotoSizes = (width: number, height: number) => {
  const ratio = (width / height).toFixed(4);
  
  return [
    `(min-width: 64rem) min(100vw - 13rem, (100vh - 11.25rem) * ${ratio}, 68rem)`,
    `(min-width: 40rem) min(100vw - 8rem, (100vh - 11.25rem) * ${ratio}, 68rem)`,
    `min(100vw - 4.5rem, (100vh - 9.25rem) * ${ratio}, 68rem)`,
  ].join(', ');
};
