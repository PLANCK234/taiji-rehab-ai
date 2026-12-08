Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    title: { type: String, value: "暂无内容" },
    description: { type: String, value: "" },
    actionText: { type: String, value: "" },
    tone: { type: String, value: "empty" },
  },
  methods: {
    onAction() {
      this.triggerEvent("action");
    },
  },
});
