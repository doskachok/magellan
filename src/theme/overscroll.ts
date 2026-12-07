import { css } from 'styled-components';

/**
 * For a coloured header at the very top of the page. iOS rubber-band overscroll drags the page down
 * and would reveal the page background between the status bar and the header; this paints the
 * header's own background upward so the gap takes its colour instead. The element must be
 * positioned (relative, sticky, …) so the pseudo-element anchors to it.
 */
export const fillOverscrollAbove = css`
  &::before {
    content: '';
    position: absolute;
    right: 0;
    bottom: 100%;
    left: 0;
    height: 100vh;
    background: inherit;
    pointer-events: none;
  }
`;
