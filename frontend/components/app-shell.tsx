import Link from "next/link";
import type { ReactNode } from "react";
import { roleLabel, type CurrentUser } from "../lib/auth";
import LogoutButton from "./logout-button";
import ShellNav from "./shell-nav";
import TaijiMark from "./taiji-mark";

const CLINICAL_ROLES = ["clinician", "clinical_approver", "research_assistant"];

/** Signed-in frame: brand, primary navigation, user identity and a persistent Demo marker. */
export default function AppShell({ user, wide = false, children }: { user: CurrentUser; wide?: boolean; children: ReactNode }) {
  const initial = user.email.slice(0, 1).toUpperCase();
  const staff = user.role !== "admin" && user.role !== "patient";
  const links = user.role === "admin" ? [{ href: "/admin", label: "人员与授权" }]
    : [{ href: "/workspace", label: "研究工作台" }, ...(CLINICAL_ROLES.includes(user.role) ? [{ href: "/clinical", label: "临床AI工作台" }] : [])];
  return <>
    <div className="demo-ribbon"><b>合成数据演示环境</b> · 演示分级与动作组合不是临床处方</div>
    <header className="shell-header">
      <div className="shell-bar" style={wide ? { maxWidth: 1380 } : undefined}>
        <Link href={staff ? "/workspace" : "/admin"} className="brand" aria-label="太极康复研究平台首页"><TaijiMark size={32} /><span>太极康复研究平台<small>太极拳康复 · 评估与训练</small></span></Link>
        <ShellNav links={links} />
        <div className="shell-user">
          <span className="user-chip" title={user.email}>
            <span className="avatar" aria-hidden="true">{initial}</span>
            <span className="who"><span>{user.email}</span><small>{roleLabel(user.role)}</small></span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
    <main style={wide ? { maxWidth: 1380 } : undefined}>{children}</main>
  </>;
}
