import { expect, it } from "vitest";
import { preparationFraming, stableFraming } from "./preparation-framing";
const points = () => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9, presence: 0.9 }));
it("keeps missing and invalid frames distinct from full visibility", () => {
  expect(preparationFraming([])).toBe("missing");
  expect(preparationFraming(points().slice(1))).toBe("unknown");
  const p = points(); p[0].x = NaN; expect(preparationFraming(p)).toBe("unknown");
  expect(preparationFraming(points())).toBe("full");
});
it.each([0, 11, 13, 15, 23, 25, 27, 31, 32])("requires visible in-frame landmark %s without guessing distance/direction", (index) => {
  const p = points();p[index].visibility = 0.1;expect(preparationFraming(p)).toBe("partial");
  p[index].visibility = 0.9;p[index].y = 1.1;expect(preparationFraming(p)).toBe("partial");
  p[index].y = 0.5;p[index].presence = 0.1;expect(preparationFraming(p)).toBe("partial");
});
it("waits for sustained evidence and immediately revokes a stale positive", () => {
  const next = stableFraming();
  expect(next("full", 0)).toBe("unknown");expect(next("full", 999)).toBe("unknown");expect(next("full", 1000)).toBe("full");
  expect(next("partial", 1100)).toBe("unknown");expect(next("partial", 2100)).toBe("partial");
  expect(next("full", 2200)).toBe("unknown");expect(next("missing", 2300)).toBe("unknown");
  expect(next("missing", 3300)).toBe("missing");expect(next("unknown", 3400)).toBe("unknown");
});
