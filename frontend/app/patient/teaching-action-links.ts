import type { PatientPublication } from "../../lib/patient-publication";
import type { LocalTeachingVideo } from "./local-teaching";

export type TaskAction = NonNullable<PatientPublication["actions"]>[number];

// Trial identity + exact label must both match. User confirmed both single-whip slots on 2026-12-08.
const links: Record<string, readonly [string, string]> = {
  "SYN-24-01": ["teaching-01", "起势"],
  "SYN-24-02": ["teaching-02", "野马分鬃"],
  "SYN-24-03": ["teaching-03", "白鹤亮翅"],
  "SYN-24-04": ["teaching-04", "左右搂膝拗步"],
  "SYN-24-05": ["teaching-05", "手挥琵琶"],
  "SYN-24-06": ["teaching-06", "左右倒卷肱"],
  "SYN-24-07": ["teaching-07", "左揽雀尾"],
  "SYN-24-08": ["teaching-08", "右揽雀尾"],
  "SYN-24-09": ["teaching-09", "单鞭"],
  "SYN-24-10": ["teaching-11", "云手"],
  "SYN-24-11": ["teaching-10", "单鞭2"],
  "SYN-24-12": ["teaching-12", "高探马"],
  "SYN-24-13": ["teaching-13", "右蹬脚"],
};

export function matchTaskVideos(actions: TaskAction[], videos: LocalTeachingVideo[]) {
  const matched: LocalTeachingVideo[] = [];
  const missing: TaskAction[] = [];
  const seen = new Set<string>();
  for (const action of actions) {
    if (seen.has(action.code)) continue;
    seen.add(action.code);
    const link = links[action.code];
    const candidates = link ? videos.filter((video) => video.id === link[0] && video.title === link[1]) : [];
    if (candidates.length === 1) matched.push(candidates[0]);
    else missing.push(action);
  }
  return { matched, missing };
}
