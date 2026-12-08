import type { ButtonHTMLAttributes, ReactNode } from "react";

/** Button that disables itself and shows a spinner + “处理中…” while its request runs. */
export default function PendingButton({ pending, pendingText = "处理中…", disabled, children, type = "button", ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { pending: boolean; pendingText?: ReactNode }) {
  return <button {...rest} type={type} disabled={disabled || pending} aria-busy={pending || undefined}>
    {pending ? pendingText : children}
  </button>;
}
