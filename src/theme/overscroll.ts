/**
 * iOS rubber-band overscroll shows the page's canvas, never elements placed above the page, so the
 * canvas takes the top bar's colour while the page is nearer its top and the page colour nearer its
 * bottom (see GlobalStyle). Screens paint their own background, so the canvas shows only in overscroll.
 */
export const trackOverscrollEdge = () => {
  const root = document.documentElement;
  const sync = () => {
    const max = root.scrollHeight - window.innerHeight;
    // scrollY goes negative while pulled down and past `max` while pushed up.
    root.dataset.edge = window.scrollY > 0 && window.scrollY > max / 2 ? 'bottom' : 'top';
  };
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
};
