/**
 * iOS rubber-band overscroll shows the document's background colour, never elements placed above the page,
 * so while the page is pulled down that colour is the top bar's (see GlobalStyle). The rest of the time it
 * stays the page colour, which is also what shows past the bottom and behind Safari's bottom toolbar.
 */
export const trackOverscroll = () => {
  const root = document.documentElement;
  const sync = () => {
    // scrollY goes negative while the page is pulled down past its top.
    if (window.scrollY < 0) root.dataset.overscroll = 'top';
    else delete root.dataset.overscroll;
  };
  window.addEventListener('scroll', sync, { passive: true });
  sync();
};
