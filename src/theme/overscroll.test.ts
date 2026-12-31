import { trackOverscroll } from './overscroll';

const scrollTo = (y: number) => {
  vi.stubGlobal('scrollY', y);
  window.dispatchEvent(new Event('scroll'));
  return document.documentElement.dataset.overscroll;
};

afterEach(() => vi.unstubAllGlobals());

it('marks the page only while it is pulled down past its top', () => {
  trackOverscroll();

  expect(document.documentElement.dataset.overscroll).toBeUndefined();
  expect(scrollTo(-40)).toBe('top');
  expect(scrollTo(0)).toBeUndefined();
  expect(scrollTo(500)).toBeUndefined();
});
