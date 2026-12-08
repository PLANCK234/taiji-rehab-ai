Component({
  options: { multipleSlots: true, styleIsolation: "apply-shared" },
  properties: {
    title: { type: String, value: "" },
    subtitle: { type: String, value: "" },
    tone: { type: String, value: "plain" },
  },
});
