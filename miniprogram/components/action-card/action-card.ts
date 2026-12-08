Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    itemId: { type: String, value: "" },
    name: { type: String, value: "" },
    grade: { type: String, value: "" },
    category: { type: String, value: "" },
    stepCount: { type: Number, value: 0 },
    explained: { type: Boolean, value: false },
  },
  methods: {
    onTap() {
      this.triggerEvent("select", { id: this.data.itemId });
    },
  },
});
