# Architecture Decision Records (ADR)

For a significant architecture, compliance, research data or model-release decision, create an immutable dated `NNNN-short-title.md` with: Context / Options / Decision / Consequences / Revisit trigger / Approvers. Supersede rather than rewriting history.

Current proposals:
- [ADR-0001](0001-modular-monolith.md): modular monolith first.
- [ADR-0002](0002-human-approved-clinical-rules.md): clinical approval gate.
- [ADR-0003](0003-frozen-offline-ml.md): frozen-snapshot offline optimization.
- [ADR-0004](0004-persistent-agent-handoff.md): repository-based checkpoint and cross-session handoff.
- [ADR-0005](0005-synthetic-auth-boundary.md): synthetic-only staff access and explicit coded-participant scope.
- [ADR-0006](0006-synthetic-intake-no-clearance.md): append-only simulated consent and screening without clinical clearance.
- [ADR-0007](0007-synthetic-manual-total-revisions.md): append-only synthetic manual SPPB total with distinct draft, confirmation and missingness.
- [ADR-0008](0008-synthetic-pose-preview-no-images.md): browser-local synthetic SVG pose shell without image collection.
- [ADR-0009](0009-synthetic-confirmed-trend.md): separate latest confirmed manual totals from pending drafts in synthetic research trend reads.
- [ADR-0010](0010-synthetic-offline-split.md): reproducible, synthetic-only offline QA and participant-level split without a target.
- [ADR-0011](0011-demo-research-profile-boundary.md): separate Demo/Research database resources and fail-closed Research admission.
- [ADR-0012](0012-training-observation-before-cycle.md): append-only observed activity and feedback before approved cycles/rules, without prescription or clinical triage.
- [ADR-0013](0013-live-coded-demo-export.md): audited single-participant live Demo CSV, excluding identity and free text; not a frozen research snapshot.
- [ADR-0014](0014-isolated-demo-rule-and-run.md): isolated `DEMO_ONLY` grade, catalog and persisted training run using existing observations/feedback.
- [ADR-0015](0015-ai-video-assessment-proposal.md): proposed pose/geometry/candidate/review pipeline; separates Tai Chi performance from scale scoring; not implemented.
- [ADR-0016](0016-local-pose-geometry-evidence.md): implemented local pose inference and server geometry evidence, independent append-only human observation review; no clinical scale/stage inference.
- [ADR-0017](0017-pose-signal-and-retry.md): preserve raw v1/v2 evidence, segment smoothing/residual noise, media-time file sampling and idempotent save recovery.
- [ADR-0025](0025-usable-demo-and-pose-v3.md): free-text correction reasons, one-step create form, real action guidance, pose-geometry-v3 posture/balance metrics, new design system; ADR-0008 preview shell removed.
- [ADR-0015](0015-separate-patient-portal.md): separate planned patient portal with self-only access, clinician-published content and synthetic-first development.
- [ADR-0016](0016-synthetic-patient-publication-card.md): append-only synthetic publish/withdraw test card without actionable plan or video content.
- [ADR-0017](0017-synthetic-patient-self-report.md): separate append-only synthetic patient facts from staff observations, with explicit unknown states and no autonomous triage.
- [ADR-0018](0018-manual-synthetic-cycle-grouping.md): manual synthetic cycle/visit grouping of existing observations without an approved schedule or outcome inference.
- [ADR-0019](0019-opt-in-synthetic-staff-admin.md): opt-in synthetic staff administration with append-only changes and seed-safe revocation.
- [ADR-0020](0020-synthetic-profile-revisions.md): append-only synthetic display profile corrections with explicit unknown legacy attribution.
- [ADR-0021](0021-observed-training-timeline-no-rate.md): scoped synthetic training observation sequence with latest feedback and no invented completion rate.
- [ADR-0022](0022-selectable-synthetic-patient-cards.md): two fixed non-actionable card choices with explicit demo confirmation and append-only selected-title snapshots; no clinical or video approval.
- [ADR-0023](0023-browser-local-pose-prototype.md): feature-gated, browser-local video pose and descriptive kinematics prototype with no upload, persistence or clinical scoring.

These are engineering **proposals**, pending team acceptance; not signed hospital governance decisions.

- [ADR-0028](0028-authorized-clinical-ai-development.md): records the supplied CKLL-20260904 ethics letter and explicit user authorization; opens clinical configuration, AI plan decisions, seeded model initialization, regression optimization and measured-performance reporting development.

- [ADR-0027](0027-persisted-sppb-timing-review.md): source-linked timing candidates and independent append-only human timing reviews; guarded rollback and paginated access.

- [ADR-0026](0026-sppb-measurement-before-scoring.md): independent, reproducible sit-to-stand timing candidates before protocol scoring; no automatic grading.

- [ADR-0024](0024-synthetic-feedback-review.md): exact-revision, append-only nonclinical staff reviews; source feedback and pose counts remain unchanged.
- [ADR-0024 本地 Demo 自动备份](0024-local-demo-backup.md)

- [ADR-0029](0029-clinical-ai-workbench.md)：版本化专家参数、自动决策/患者推送、冻结回归和独立评测。
- [ADR-0029](0029-patient-camera-handoff.md)：患者准备流所有权提升，训练借用同一摄像头，手动开始并隔离计数，离开释放。

- [ADR-0030](0030-patient-post-training-analysis.md)：训练后取景结果、零／非法计数与显式反馈保存分离，不把工程覆盖率当作动作分数。

- [ADR-0031](0031-lan-only-mobile-test-gateway.md)：短期本机CA与私网HTTPS手机测试入口，精确来源、Secure Cookie及原库回退。
- [ADR-0032](0032-miniprogram-bearer-tokens.md)：小程序 Bearer access/refresh 令牌（仅存哈希、轮换与重放检测）；仅 Bearer 免 CSRF；`/me/overview` 手机聚合接口。
