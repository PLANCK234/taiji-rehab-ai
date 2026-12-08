import { expect, it } from "vitest";
import { preparationFraming, stableFraming } from "./preparation-framing";
const points = () => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9, presence: 0.9 }));
  p[0].y = 0.15; p[31].y = p[32].y = 0.85; p[15].x = 0.3; p[16].x = 0.7;
  return p;
};
it("keeps missing and invalid frames distinct from full visibility", () => {
  expect(preparationFraming([])).toBe("missing");
  expect(preparationFraming(points().slice(1))).toBe("unknown");
  const p = points(); p[0].x = NaN; expect(preparationFraming(p)).toBe("unknown");
  expect(preparationFraming(points())).toBe("full");
});
it.each([0, 11, 13, 15, 23, 25, 27, 31, 32])("requires visible in-frame landmark %s before giving specific guidance", (index) => {
  const p = points();p[index].visibility = 0.1;expect(preparationFraming(p)).toBe("partial");
  p[index].visibility = 0.9;p[index].y = 1.1;expect(preparationFraming(p)).not.toBe("full");
  p[index].y = 0.5;p[index].presence = 0.1;expect(preparationFraming(p)).toBe("partial");
});
it("waits for sustained evidence and immediately revokes a stale positive", () => {
  const next = stableFraming();
  expect(next("full", 0)).toBe("unknown");expect(next("full", 999)).toBe("unknown");expect(next("full", 1000)).toBe("full");
  expect(next("partial", 1100)).toBe("unknown");expect(next("partial", 2100)).toBe("partial");
  expect(next("full", 2200)).toBe("unknown");expect(next("missing", 2300)).toBe("unknown");
  expect(next("missing", 3300)).toBe("missing");expect(next("unknown", 3400)).toBe("unknown");
});

it("maps screen directions consistently with mirrored and original previews", () => {
  const left = points().map((p) => ({ ...p, x: p.x - 0.2 }));
  const right = points().map((p) => ({ ...p, x: p.x + 0.2 }));
  expect(preparationFraming(left)).toBe("screen-right");
  expect(preparationFraming(left, true)).toBe("screen-left");
  expect(preparationFraming(right)).toBe("screen-left");
  expect(preparationFraming(right, true)).toBe("screen-right");
  expect(preparationFraming(points(), true)).toBe("full");
});
it("uses image extent for back and camera-height hints, not body depth or inferred missing joints", () => {
  const close = points(); close[0].y = 0.04; close[31].y = close[32].y = 0.96;
  expect(preparationFraming(close)).toBe("back");
  const wide = points(); wide[15].x = 0.02; wide[16].x = 0.98;
  expect(preparationFraming(wide)).toBe("back");
  const high = points().map((p) => ({ ...p, y: p.y - 0.13 }));
  expect(preparationFraming(high)).toBe("camera-height");
  close[31].visibility = 0.1; expect(preparationFraming(close)).toBe("partial");
  const collapsed = points().map((p) => ({ ...p, x: 0.5, y: 0.5 }));
  expect(preparationFraming(collapsed)).toBe("unknown");
});
it("withholds alternating directions until stable and cancels old full guidance immediately", () => {
  const next = stableFraming(); next("full", 0); expect(next("full", 1000)).toBe("full");
  expect(next("screen-left", 1100)).toBe("unknown");
  expect(next("screen-right", 1800)).toBe("unknown");
  expect(next("screen-left", 2500)).toBe("unknown");
  expect(next("screen-left", 3499)).toBe("unknown");
  expect(next("screen-left", 3500)).toBe("screen-left");
  expect(next("partial", 3600)).toBe("unknown");
});
it("rejects implausible coordinates and invalid confidences instead of giving directional advice", () => {
  const p = points(); p[15].x = 100; expect(preparationFraming(p)).toBe("unknown");
  p[15].x = 0.3; p[15].visibility = 2; expect(preparationFraming(p)).toBe("unknown");
  p[15].visibility = 0.9; p[15].presence = -1; expect(preparationFraming(p)).toBe("unknown");
});
