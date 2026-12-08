/**
 * Small, dependency-free feedback bus shared by every page.
 *
 * - `toast` queues short success/failure messages for the global `<Toaster />`.
 * - `apiSend` reports write start/end here so the global activity bar and the
 *   clicked button can show a pending state while a request is in flight.
 * - Messages are only emitted after the server answered: we never pretend success.
 */

export type ToastTone = "success" | "error" | "info";
export type ToastItem = { id: number; tone: ToastTone; message: string; count: number };

type Listener = () => void;

const listeners = new Set<Listener>();
let toasts: ToastItem[] = [];
let inflight = 0;
let navigating = false;
let sequence = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeFeedback(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getToasts(): ToastItem[] {
  return toasts;
}

export function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  toasts = toasts.filter(item => item.id !== id);
  emit();
}

const DURATION: Record<ToastTone, number> = { success: 3200, info: 3600, error: 6000 };
const MAX_VISIBLE = 3;

/** Shows a short message; identical consecutive messages are merged into one with a counter. */
export function toast(message: string, tone: ToastTone = "info"): number {
  const last = toasts.at(-1);
  let id: number;
  if (last && last.message === message && last.tone === tone) {
    id = last.id;
    toasts = [...toasts.slice(0, -1), { ...last, count: last.count + 1 }];
    const timer = timers.get(id);
    if (timer) clearTimeout(timer);
  } else {
    id = ++sequence;
    toasts = [...toasts, { id, tone, message, count: 1 }].slice(-MAX_VISIBLE);
  }
  if (typeof setTimeout === "function") timers.set(id, setTimeout(() => dismissToast(id), DURATION[tone]));
  emit();
  return id;
}
toast.success = (message: string) => toast(message, "success");
toast.error = (message: string) => toast(message, "error");
toast.info = (message: string) => toast(message, "info");

/** Default wording used when a caller does not supply its own. Never copies the inline error text. */
export const DEFAULT_SUCCESS = "已保存到数据库";
export const DEFAULT_FAILURE = "操作未完成，请查看页面上的说明";

export function isBusy(): boolean {
  return inflight > 0 || navigating;
}

/* ----- Button pending marker -------------------------------------------- */

let lastPressed: { element: HTMLElement; at: number } | null = null;
const marked = new Map<HTMLElement, number>();

/** Remember the control the user just pressed so a following write can mark it busy. */
export function notePressed(element: HTMLElement | null): void {
  lastPressed = element ? { element, at: Date.now() } : null;
}

function pressedControl(): HTMLElement | null {
  if (!lastPressed || Date.now() - lastPressed.at > 1500 || !lastPressed.element.isConnected) return null;
  return lastPressed.element;
}

/* ----- Write lifecycle (called by lib/api.ts) --------------------------- */

export type WriteToken = { element: HTMLElement | null };

export function beginWrite(): WriteToken {
  inflight += 1;
  const element = typeof document === "undefined" ? null : pressedControl();
  if (element) {
    marked.set(element, (marked.get(element) ?? 0) + 1);
    element.setAttribute("aria-busy", "true");
    element.dataset.pending = "true";
  }
  emit();
  return { element };
}

export function endWrite(token: WriteToken, outcome: { ok: boolean; feedback?: string | false }): void {
  inflight = Math.max(0, inflight - 1);
  const element = token.element;
  if (element) {
    const left = (marked.get(element) ?? 1) - 1;
    if (left <= 0) {
      marked.delete(element);
      element.removeAttribute("aria-busy");
      delete element.dataset.pending;
    } else marked.set(element, left);
  }
  if (outcome.feedback !== false) {
    if (outcome.ok) toast.success(outcome.feedback ?? DEFAULT_SUCCESS);
    else toast.error(DEFAULT_FAILURE);
  }
  emit();
}

/* ----- Navigation progress ---------------------------------------------- */

let navTimer: ReturnType<typeof setTimeout> | null = null;

export function startNavigation(): void {
  navigating = true;
  if (navTimer) clearTimeout(navTimer);
  // Safety net: never leave the bar running if a navigation is cancelled.
  navTimer = setTimeout(() => { navigating = false; emit(); }, 12_000);
  emit();
}

export function finishNavigation(): void {
  if (!navigating) return;
  navigating = false;
  if (navTimer) clearTimeout(navTimer);
  navTimer = null;
  emit();
}

/** Test helper: reset module state between tests. */
export function resetFeedbackForTests(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  toasts = [];
  inflight = 0;
  navigating = false;
  lastPressed = null;
  marked.clear();
  emit();
}
