import { client, getOverview, listDemoActions } from "../../api/index";
import { messageOf } from "../../api/errors";
import { cachedOverview, rememberItems, rememberOverview } from "../../utils/session";
import {
  catalogItems,
  categoriesOf,
  filterItems,
  GRADE_TABS,
  isStaffRole,
  patientItems,
} from "../../utils/view-model";
import type { LibraryItem } from "../../utils/view-model";

let allItems: LibraryItem[] = [];

Page({
  data: {
    state: "loading" as string,
    errorMessage: "",
    staff: false,
    query: "",
    gradeTabs: GRADE_TABS.map((value) => ({ value, label: value === "全部" ? "全部" : `${value}级` })),
    activeGrade: "全部",
    categories: [] as string[],
    activeCategory: "全部",
    items: [] as LibraryItem[],
    total: 0,
  },

  onLoad() {
    this.load();
  },

  async load() {
    this.setData({ state: "loading", errorMessage: "" });
    const staff = isStaffRole(client.currentUser()?.role);
    try {
      if (staff) {
        allItems = catalogItems(await listDemoActions());
      } else {
        let overview = cachedOverview();
        if (!overview || overview.kind !== "patient") {
          overview = await getOverview();
          rememberOverview(overview);
        }
        allItems = overview.kind === "patient" ? patientItems(overview) : [];
      }
      rememberItems(allItems);
      this.setData({ staff, categories: categoriesOf(allItems), total: allItems.length, state: "ready" });
      this.applyFilter();
    } catch (error) {
      this.setData({ state: "error", errorMessage: messageOf(error) });
    }
  },

  applyFilter() {
    const { query, activeGrade, activeCategory } = this.data;
    this.setData({ items: filterItems(allItems, query, activeGrade, activeCategory) });
  },

  onSearch(event: WechatMiniprogram.Input) {
    this.setData({ query: event.detail.value });
    this.applyFilter();
  },

  onClearSearch() {
    this.setData({ query: "" });
    this.applyFilter();
  },

  onGrade(event: WechatMiniprogram.BaseEvent) {
    this.setData({ activeGrade: event.currentTarget.dataset.value as string });
    this.applyFilter();
  },

  onCategory(event: WechatMiniprogram.BaseEvent) {
    this.setData({ activeCategory: event.currentTarget.dataset.value as string });
    this.applyFilter();
  },

  onSelect(event: WechatMiniprogram.CustomEvent<{ id: string }>) {
    wx.navigateTo({ url: `/pages/action/action?id=${encodeURIComponent(event.detail.id)}` });
  },

  onRetry() {
    this.load();
  },

  onEmptyAction() {
    if (this.data.total === 0) this.load();
    else this.onResetFilters();
  },

  onResetFilters() {
    this.setData({ query: "", activeGrade: "全部", activeCategory: "全部" });
    this.applyFilter();
  },
});
