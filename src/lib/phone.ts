// What only a phone or a tablet gets. A computer with a mouse matches none of these, however narrow its window.
// src/pages/HomePage.phone.css repeats the conditions, because a stylesheet cannot read them from here.

/** Used with a finger, and moving things are welcome. */
export const TOUCH_LIVE = '(pointer: coarse) and (prefers-reduced-motion: no-preference)'

/** Held upright, and not too low for a scene that stands still while the page scrolls. */
export const PHONE_LIVE = `${TOUCH_LIVE} and (max-width: 1023px) and (min-height: 500px) and (orientation: portrait)`

/** A tablet as wide as a computer has the scenes of a computer. */
export const TABLET_LIVE = `${TOUCH_LIVE} and (min-width: 1024px) and (min-height: 600px)`
