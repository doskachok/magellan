/**
 * iOS shows the keyboard only for a focus() made during the tap itself, so a screen that focuses its
 * field once it has loaded gets a caret but no keyboard. Call this from the tap that opens such a screen:
 * it focuses a stand-in input straight away, and once the keyboard is up iOS lets the new screen's
 * `autoFocus` take focus over and keep the keyboard open.
 */
export const openKeyboardEarly = (inputMode: 'decimal' | 'text' = 'text') => {
  const input = document.createElement('input');
  input.inputMode = inputMode;
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  // 16px stops iOS zooming in on focus; fixed and transparent so nothing moves or shows.
  input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px';
  document.body.append(input);
  input.focus({ preventScroll: true });
  input.addEventListener('blur', () => input.remove(), { once: true });
  // If the screen never takes focus (slow load, failed navigation), let the keyboard go.
  setTimeout(() => {
    if (document.activeElement === input) input.blur();
  }, 3000);
};
