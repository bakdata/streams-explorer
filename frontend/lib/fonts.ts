const TIMEOUT = 1000;

/** The graph measures text to size its cards, so the font must be there first. */
export const loadFonts = () =>
  Promise.race([
    Promise.allSettled([
      document.fonts.load('400 13px "Geist Variable"'),
      document.fonts.load('400 12px "Geist Mono Variable"'),
    ]),
    new Promise((resolve) => setTimeout(resolve, TIMEOUT)),
  ]);
