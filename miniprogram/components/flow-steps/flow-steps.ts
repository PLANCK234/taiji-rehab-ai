Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    steps: { type: Array, value: ["学习", "准备", "训练", "反馈"] },
    current: { type: Number, value: 0 },
  },
});
