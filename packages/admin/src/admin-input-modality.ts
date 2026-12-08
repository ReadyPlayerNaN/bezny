/** Focus-on-mount is a desktop affordance: coarse pointers get the virtual
 * keyboard instead, so fields must not grab focus on touch devices. */
export const prefersFinePointer = (): boolean =>
  typeof window.matchMedia !== "function" ||
  !window.matchMedia("(pointer: coarse)").matches;
