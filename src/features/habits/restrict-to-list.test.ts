import { describe, expect, it } from "vitest";

import { restrictToList } from "./restrict-to-list";

type Args = Parameters<typeof restrictToList>[0];

const rect = (top: number, height: number) => ({
  top,
  bottom: top + height,
  left: 0,
  right: 300,
  width: 300,
  height,
});

/** A list from y=100 to y=400 (three rows of 100) with the middle row being dragged. */
const drag = (y: number, x = 0) =>
  restrictToList({
    transform: { x, y, scaleX: 1, scaleY: 1 },
    draggingNodeRect: rect(200, 100),
    containerNodeRect: rect(100, 300),
  } as unknown as Args);

describe("restrictToList", () => {
  it("lets the row move freely inside the list", () => {
    expect(drag(40).y).toBe(40);
    expect(drag(-60).y).toBe(-60);
  });

  it("stops at the end of the last row however far the finger goes", () => {
    expect(drag(100).y).toBe(100); // exactly the last slot
    expect(drag(900).y).toBe(100);
  });

  it("stops at the top of the first row", () => {
    expect(drag(-100).y).toBe(-100);
    expect(drag(-900).y).toBe(-100);
  });

  it("never moves sideways", () => {
    expect(drag(10, 80).x).toBe(0);
  });

  it("only locks the axis when the boxes are not measured yet", () => {
    const result = restrictToList({
      transform: { x: 50, y: 70, scaleX: 1, scaleY: 1 },
      draggingNodeRect: null,
      containerNodeRect: null,
    } as unknown as Args);
    expect(result).toMatchObject({ x: 0, y: 70 });
  });

  it("does not move a row that fills the whole list", () => {
    const result = restrictToList({
      transform: { x: 0, y: 200, scaleX: 1, scaleY: 1 },
      draggingNodeRect: rect(100, 100),
      containerNodeRect: rect(100, 100),
    } as unknown as Args);
    expect(result.y).toBe(0);
  });
});
