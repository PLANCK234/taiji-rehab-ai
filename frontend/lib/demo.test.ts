import { describe, expect, it } from "vitest";
import { actionMeta, completionRate, completionRateText, filterActions, type DemoAction } from "./demo";

const action = (id: string, name: string, category: string, demo_grade: string, steps = 4): DemoAction => ({
  id, name, category, demo_grade, explanation: `${name}说明`, steps: Array.from({ length: steps }, (_, i) => `步骤${i + 1}`),
  display_order: 1, marker: "DEMO_ONLY",
});
const library = [
  action("I-02", "云手", "上肢", "I"), action("II-02", "简化云手", "上肢", "II"),
  action("III-01", "坐位起势", "坐位", "III", 3), action("III-03", "扶椅重心转移", "扶椅", "III"),
];

describe("completion rate", () => {
  it("shows a dash when no run started in the window, never 0%", () => {
    expect(completionRate(undefined)).toBeNull();
    expect(completionRate({ window_days: 7, started: 0, completed: 0 })).toBeNull();
    expect(completionRateText({ window_days: 7, started: 0, completed: 0 })).toBe("—");
    expect(completionRateText(null)).toBe("—");
  });

  it("rounds completed / started from persisted runs", () => {
    expect(completionRateText({ window_days: 7, started: 2, completed: 1 })).toBe("50%");
    expect(completionRateText({ window_days: 7, started: 3, completed: 2 })).toBe("67%");
    expect(completionRateText({ window_days: 7, started: 1, completed: 0 })).toBe("0%");
    expect(completionRate({ window_days: 7, started: 1, completed: 5 })).toBe(100);
  });
});

describe("action library filters", () => {
  it("combines search, grade tab and category rail", () => {
    expect(filterActions(library, { query: "简化云手", grade: "", category: "" }).map(item => item.id)).toEqual(["II-02"]);
    expect(filterActions(library, { query: " 云手 ", grade: "", category: "" })).toHaveLength(2);
    expect(filterActions(library, { query: "", grade: "III", category: "" })).toHaveLength(2);
    expect(filterActions(library, { query: "", grade: "III", category: "扶椅" }).map(item => item.id)).toEqual(["III-03"]);
    expect(filterActions(library, { query: "", grade: "IV", category: "" })).toEqual([]);
  });

  it("derives step count from persisted steps and never invents an intensity", () => {
    expect(actionMeta(library[2])).toBe("3步 · 强度未设定");
  });
});
