import { gradeSeal } from "../../utils/view-model";

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    grade: { type: String, value: "" },
  },
  data: { label: "未" },
  observers: {
    grade(value: string) {
      this.setData({ label: gradeSeal(value || null) });
    },
  },
});
