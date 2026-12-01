import { describe, expect, it } from "vitest";
import {
  movePanelRow,
  orderPanelRows,
  panelRowSlot,
  panelWrapSlot,
  samePanelRowOrder,
} from "../src/lib/panel-rows";

describe("orderPanelRows", () => {
  const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("keeps schema order without a saved list", () => {
    expect(orderPanelRows(rows, undefined).map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("applies a saved order and appends new rows", () => {
    expect(orderPanelRows(rows, ["c", "a", "gone"]).map((row) => row.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });
});

describe("movePanelRow", () => {
  it("inserts after the dragged row is removed", () => {
    expect(movePanelRow(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
    expect(samePanelRowOrder(["a", "b"], movePanelRow(["a", "b"], "a", 0))).toBe(true);
  });
});

describe("panelRowSlot", () => {
  const rows = [
    { id: "a", top: 0, bottom: 28 },
    { id: "b", top: 36, bottom: 64 },
  ];

  it("moves the lower row above the first", () => {
    expect(panelRowSlot(rows, "b", 10)).toMatchObject({ index: 0 });
  });

  it("keeps a row when the pointer stays on it", () => {
    expect(panelRowSlot(rows, "b", 50)?.index).toBe(1);
  });
});

describe("panelWrapSlot", () => {
  const tiles = [
    { id: "a", left: 0, right: 100, top: 0, bottom: 120 },
    { id: "b", left: 108, right: 208, top: 0, bottom: 120 },
    { id: "c", left: 0, right: 100, top: 128, bottom: 248 },
  ];

  it("takes the place of the tile under the pointer", () => {
    expect(panelWrapSlot(tiles, "b", 40, 60)?.index).toBe(0);
    expect(movePanelRow(["a", "b", "c"], "b", 0)).toEqual(["b", "a", "c"]);
  });

  it("stays put while the pointer is still on the dragged tile", () => {
    expect(panelWrapSlot(tiles, "b", 150, 60)).toBeNull();
  });

  it("reaches a tile on the next line", () => {
    expect(panelWrapSlot(tiles, "a", 40, 180)?.index).toBe(2);
    expect(movePanelRow(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });
});
