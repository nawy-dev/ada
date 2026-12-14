import type { Modifier } from "@dnd-kit/core";

/**
 * Keeps a dragged habit inside its list: straight up and down only, and never above the first row
 * or below the last one. Without the bounds the card followed the finger far into the empty space
 * under the list, which looks broken and makes the drop position unclear.
 *
 * dnd-kit hands us the dragged row's box and the box of the row's parent element, which is the
 * `<ul>` holding every row of that list.
 */
export const restrictToList: Modifier = ({ transform, draggingNodeRect, containerNodeRect }) => {
  if (!draggingNodeRect || !containerNodeRect) return { ...transform, x: 0 };

  const highest = containerNodeRect.top - draggingNodeRect.top; // negative or zero: how far it may go up
  const lowest = containerNodeRect.bottom - draggingNodeRect.bottom; // positive or zero: how far down
  return {
    ...transform,
    x: 0,
    y: Math.min(Math.max(transform.y, highest), Math.max(highest, lowest)),
  };
};
