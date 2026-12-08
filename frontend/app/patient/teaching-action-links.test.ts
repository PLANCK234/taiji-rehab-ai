import { expect, it } from "vitest";
import { matchTaskVideos } from "./teaching-action-links";

const clip = (id: string, title: string) => ({ id, title, duration_seconds: 5 });
it("matches explicit identities in task order and deduplicates action codes", () => {
  const actions = [{ code: "SYN-24-10", title: "云手" }, { code: "SYN-24-01", title: "起势" }];
  expect(matchTaskVideos([...actions, actions[0]], [clip("teaching-01", "起势"), clip("teaching-11", "云手")]))
    .toEqual({ matched: [clip("teaching-11", "云手"), clip("teaching-01", "起势")], missing: [] });
});
it("keeps both single-whip slots unresolved instead of guessing between takes", () => {
  const actions = [{ code: "SYN-24-09", title: "单鞭" }, { code: "SYN-24-11", title: "单鞭" }];
  expect(matchTaskVideos(actions, [clip("teaching-09", "单鞭"), clip("teaching-10", "单鞭2")])).toEqual({ matched: [], missing: actions });
});
it("never substitutes renamed, reordered, duplicate or missing assets or unknown actions", () => {
  const actions = [{ code: "SYN-24-01", title: "起势" }, { code: "unknown", title: "云手" }];
  for (const videos of [[], [clip("teaching-01", "云手")], [clip("other", "起势")], [clip("teaching-01", "起势"), clip("teaching-01", "起势")]]) {
    expect(matchTaskVideos(actions, videos)).toEqual({ matched: [], missing: actions });
  }
});
