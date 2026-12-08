"use client";

import { useCallback, useRef, useState } from "react";
import type { WriteResult } from "./api";

/**
 * Runs one write at a time: exposes `pending` for the control, ignores repeated
 * presses while a request is running, and returns the honest server result.
 * Success/failure toasts are emitted by `apiSend` itself.
 */
export function useAction() {
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const run = useCallback(async <T,>(action: () => Promise<WriteResult<T>>): Promise<WriteResult<T> | null> => {
    if (running.current) return null;
    running.current = true;
    setPending(true);
    try {
      return await action();
    } finally {
      running.current = false;
      setPending(false);
    }
  }, []);
  return { pending, run };
}
