# REST API contract (proposed /api/v1)

## 小程序 Bearer 令牌与聚合接口（DEMO-V2-86，ADR-0032）

| 路径 | 行为 |
|---|---|
| POST `/api/v1/auth/token` | `{email,password}`；Argon2 校验，与 `/auth/login` 共用限流键（15 分钟 5 次失败后 429）；返回 `{access_token(tja_…), token_type:"bearer", expires_in:3600, refresh_token(tjr_…), refresh_expires_in:1209600, user}`。不设 Cookie，不检查 Origin。审计 `token_issue`。 |
| POST `/api/v1/auth/token/refresh` | `{refresh_token}`；行锁后轮换，返回新的一对（同一 family）。已轮换的 refresh 再次出现 → 撤销整个 family 并 401（审计 `token_refresh/reuse_detected`）；过期/撤销/未知/账号停用 → 401 + `WWW-Authenticate: Bearer`。 |
| POST `/api/v1/auth/token/revoke` | `{refresh_token}`；撤销其 family；未知令牌同样 204。 |
| 任意受保护路由 + `Authorization: Bearer <access>` | 与 Cookie 会话二选一：带此头只按 Bearer 校验，失败 401，不回退 Cookie。Bearer 写请求**免** `X-CSRF-Token`/Origin，仍需 `Idempotency-Key`、角色、对象范围与模拟同意。`POST /auth/logout` 携 Bearer 时撤销该 family。 |
| GET `/api/v1/me/overview` | Demo 限定。患者：`{kind:"patient", study_code, consent_current, publication, clinical_plan_state, clinical_plan, teaching_video:{available,status}, feedback_state:no_task|not_recorded|recorded, latest_report, recent:{window_days,reports,performed}}`；READ_ROLES 工作人员：`{kind:"staff", role, participants:[{id,study_code,grade,grade_rule_version,run_status,run_started_at}]}`；其他角色 403。一次授权、一行 `read/overview` 审计；未知为 null，不计算完成率。 |

`/patient/reports` 写入新增可选 `rpe`（整数 6–20）与 `difficulty`（`too_easy|suitable|too_hard`），仅 `activity_state=performed` 时允许，省略即未知；响应同名字段可为 null。


## 坐站测量接口（DEMO-V2-64）

| 方法/路径 | 合同 |
|---|---|
| POST `/participants/{id}/sppb-measurements` | `{source_analysis_id, manual_start_ms?: number|null}`；来源必须为同一对象已保存pose；服务端固定`sppb-measure-v1`，不接受客户端result/算法参数；201返回id、source_analysis_id、algorithm_version、result、created_by/at |
| GET `/participants/{id}/sppb-measurements?limit=20&offset=0` | `{items,total,limit,offset}`；limit1..100，offset0..1000000；按created_at/id降序，不含骨架输入 |
| GET `/sppb-measurements/{id}` | 候选原值 + `reviews`按修订递增 + 独立`human_confirmation`或null |
| POST `/sppb-measurements/{id}/reviews` | `{expected_revision,decision,reason,start_ms?,fifth_stand_ms?}`；decision为accepted_timing/modified_timing/needs_retake/rejected；修正需完整且0≤start<end≤源录像末时刻，其余不允许替换时间；201返回人员/时间/修订 |

创建角色clinician/research_assistant，读取为已有READ_ROLES，复核clinician/clinical_approver；所有请求检查研究与对象范围，所有写入含当前模拟同意、CSRF及Idempotency-Key。重试也重新授权；同键同内容回放原资源、变内容409，版本冲突409。未知候选不可直接接受（422），可明确修正或重测；失败事务不保留收据。

人工修正为独立完整快照，不继承旧版；接受使用AI原值，重测/拒绝令当前投影null。人工投影含HUMAN_CONFIRMATION、复核id/版本/人员/时间及计时。AI候选含MODEL_CANDIDATE及质量/原因，SPPB分始终null；无评估或分级副作用。接口仅用于合成Demo。见 [验收](../testing/SPPB_SERVICE_VALIDATION.md)。

## 2026-11-26 已实现的合成视频姿态分析

**DEMO-V2-19/ADR-0018增补**：新建分析使用`pose-geometry-v3`（v1/v2 原样保留）。`result.posture`：`trunk_lean_median_deg`、`trunk_lean_range_p05_p95_deg`、`trunk_lean_variation_status`、`pelvis_lateral_range_pct_torso`、`pelvis_vertical_range_pct_torso`（占中位躯干长度%）、`valid_frames`、`coverage`、`reason`；`result.symmetry.{elbow,shoulder,knee}`：`left_range_deg`、`right_range_deg`、`difference_deg`（左−右，平滑幅度）；`series[].angles.trunk_lean`。关键点不足时为 null。所有 `change_reason` 改为自由文本（去空白，≤240，空白=未填），不再要求 `SYN-` 代码。

**DEMO-V2-15增补**：新建分析使用`pose-geometry-v2`，旧v1结果不重算。原metrics字段保留，新增`smoothed_range_p05_p95_deg`、`noise_sigma_deg`、`noise_residual_count`、`variation_status`（insufficient_data/within_residual_noise/above_residual_noise）；`series`新增逐帧`smoothed_angles`，缺失仍为null。`signal_processing`保存参数与方法。仅高频残差代理，不是临床置信度。列表仍返回最近50条，但仅摘要（不返回series、不加载原关键点列）；GET详情返回原输入、完整series及复核。客户端提交失败使用同一Idempotency-Key重试；不同输入复用键仍409。字段与原量表/阶段不混用，详见[ADR-0017](../decisions/0017-pose-signal-and-retry.md)。

| 路径 | 行为 |
|---|---|
| GET/POST `/api/v1/participants/{id}/pose-analyses` | 授权列表（最近50条）/幂等创建；POST仅clinician/research_assistant，需当前模拟同意、CSRF、Idempotency-Key |
| GET `/api/v1/pose-analyses/{id}` | 授权详情：原关键点输入、服务器指标、输入SHA-256、算法/模型版本及人工复核历史 |
| POST `/api/v1/pose-analyses/{id}/reviews` | clinician/clinical_approver追加观察复核；需同意、CSRF、幂等；expected_revision过期409；无指标不可accepted_observations |

`PoseInput`仅接受`synthetic_video/synthetic_camera`，模型版本`mediapipe-pose-lite-float16-v1`及固定哈希；width/height、support、3–1800帧。每帧时间从0起严格递增、≤300000ms；landmarks恰33个或空，点包含有限x/y/z/visibility；pose_count为0/1/2，只有单人帧携带关键点，多人不选择第一个人。输入坐标域见OpenAPI；画面外/低可见点不计算角度。原视频不在请求中。

`result`由服务端`pose-geometry-v1`计算，包含六关节角度中位数、P5–P95范围、有效覆盖/观察时间、逐帧角度及measured/not_assessable。角度为空不会转零。模型/算法版本、marker=DEMO_ONLY、evidence_type=MODEL_CANDIDATE保留；clinical_score与rehabilitation_stage为null。复核只确认观察指标，不发布分级或治疗建议。无修改/删除原分析接口；重跑使用新记录。详见[验证](../testing/AI_POSE_VALIDATION.md)。
合成卡片选项提供 `SYN-24-01` 至 `SYN-24-24`。发布可提交 1–24 个互异的 `action_codes`，需确认选择，不能同时提交旧卡片代码。服务端按套路顺序保存动作编号与标题快照，通过 `actions` 返回；旧请求和旧记录仍兼容。[动作目录依据](https://tyxy.yau.edu.cn/__local/F/30/A4/06C022E94C47A353D1926073185_0B9FAB4F_1A977B.pdf?e=.pdf)

新建任务关联的合成自报可带 `pose_summary`。仅接受三个整数计数 `sample_count`、`detected_count`、`framing_check_pass_count`；总采样大于零，取景通过数不大于检出数，检出数不大于总数。自报视图返回可空摘要；修订保留首次提交摘要。该字段不接收画面、逐帧内容、评分或角度。

合成患者新增自报时可传可选的 `publication_version`。服务端在本人作用域检查该版本为当前有效发布，撤回或替换后以 409 拒绝新关联。自报返回可空的 `publication_version`；已有记录保持空值，更正沿用原关联。

合成患者卡片选项响应在 `code`、`title` 之外返回 `message`，供获分配医护预览；其正文与患者投影由同一服务端常量生成。响应增量字段不改变发布请求。

**Status**: Sprint 1 implements authentication, coded reads and synthetic intake; S2-01 adds synthetic manual SPPB total assessment entry, and ENG-02A adds a read-only trend projection. Other routes remain design proposals. `GET /health` (`{"status":"ok"}`) and DB `GET /ready` (`{"status":"ready"}` or 503) are public. Implemented business routes are prefixed `/api/v1`; use JSON, UUIDs, server-side session/RBAC/study/participant scope. All require authentication except login. Error format is in [ERRORS.md](ERRORS.md).

| Implemented path | Behavior |
|---|---|
| POST `/api/v1/auth/login` | Validates email/password, rate limits, issues opaque HttpOnly session and readable CSRF cookie; generic failure. Origin must match `APP_PUBLIC_URL`; only synthetic local/test Demo with an HTTP loopback URL also accepts the same-port `localhost`/`127.0.0.1` alias. Other origins are 403 before credential checking. |
| GET `/api/v1/auth/me` | Current staff ID, email, role; 401 if absent/expired/revoked |
| POST `/api/v1/auth/login` | Validates email/password, rate limits, issues opaque HttpOnly session and readable CSRF cookie; generic failure |
| GET `/api/v1/auth/me` | Current account ID, email, role; 401 if absent/expired/revoked |
| POST `/api/v1/auth/logout` | Requires matching CSRF header and cookie; revokes session |
| GET `/api/v1/studies` | Lists only assigned synthetic study codes |
| GET `/api/v1/participants/{id}` | Returns code only when role, study assignment and participant assignment all permit it; otherwise 403 |
| GET `/api/v1/participants` | Lists coded objects only when role, study and object assignments permit them |
| POST `/api/v1/participants` | Creates a `SYN-` coded object in an assigned study and assigns its creator; clinician/assistant only |
| GET/POST `/api/v1/participants/{id}/consents` | Reads/adds append-only simulated consent records; document/purpose codes must start `SYN-` |
| GET/POST `/api/v1/participants/{id}/screenings` | Reads/adds append-only `yes`/`no`/`unknown` synthetic item records; writing requires latest consent decision `granted` |
| GET `/api/v1/participants/{id}/assessments` | Lists baseline/revisit manual-total assessments within assigned study and object scope |
| GET `/api/v1/participants/{id}/assessment-trend` | Read-only, audited manual-total sequence for clinician/clinical approver/research assistant with both study and object assignment; unknown/unassigned/analyst return 403 |
| POST `/api/v1/assessments` | Creates one unrecorded draft for an assigned participant with current simulated consent; clinician/assistant |
| GET `/api/v1/assessments/{id}` | Returns current revision and newest-first full history within assigned scope |
| PUT `/api/v1/assessments/{id}/measurements` | Appends a manual `sppb_total` draft with `expected_revision`; clinician/assistant |
| POST `/api/v1/assessments/{id}/confirm` | Appends a confirmed copy of the current recorded draft; clinician/clinical approver |
| GET/POST `/api/v1/participants/{id}/training-sessions` | Scoped list / idempotent creation of **observed** activity only; current simulated consent required to create; no cycle or prescription yet |
| GET `/api/v1/training-sessions/{id}` | Scoped, audited observation detail |
| GET/PUT `/api/v1/training-sessions/{id}/feedback` | Ordered append-only feedback history / expected-revision write; first revision 0, later corrections require reason; missing vs recorded mutually exclusive |
| GET/POST `/api/v1/participants/{id}/safety-events` | Scoped list / independent idempotent fact report, possible before feedback; no clinical severity, escalation SLA or notification |
| GET `/api/v1/participants/{id}/research-export.csv` | Audited, single-object live Demo CSV for existing read roles only; all synthetic consent/screening records, assessment/manual-observation/feedback/visit/patient-report revisions, synthetic cycle containers, training sessions and event existence, no identity/free text; patient role denied; response has `X-Row-Count`, `X-Content-SHA256`, `X-Export-Mode: live-demo` and `Cache-Control: no-store` |
| GET `/api/v1/participants/{id}/training-timeline` | Assigned staff only; ordered observed sessions with time, completion state, actual minutes and latest feedback state/RPE; absent or missing feedback keeps RPE null; no plan denominator, completion rate, free text or clinical inference; audited, no-store |
| GET `/api/v1/patient/me` | Demo-only patient role with active binding; returns own synthetic `study_code` and optional current non-actionable publication card; 403 when no active self binding, 401 when session is invalid; audit; no staff data, Demo plan or clinical advice |
| POST `/api/v1/participants/{id}/demo-patient-binding/revoke` | Assigned clinician with CSRF revokes the active synthetic patient binding and its active sessions; audited; 404 if no active binding |
| GET `/api/v1/participants/{id}/demo-patient-publications` | Assigned staff reads append-only synthetic publication/withdrawal versions; patient role denied |
| POST `/api/v1/participants/{id}/demo-patient-publications` | Assigned clinician only; fixed non-actionable card, `publish|withdraw`, `expected_version`, literal synthetic acknowledgement, CSRF and idempotency key; no client plan/video content accepted |
| GET `/api/v1/participants/{id}/demo-patient-publication-readiness` | Demo-only, assigned clinician and `SYN-` object; audited, no-store `{simulated_consent_granted,active_patient_binding,can_publish}` snapshot for UI guidance; POST rechecks all gates |

`DEMO-V2-11` adds one seed-only synthetic patient binding and an independent `/patient` page. Patient role is denied staff study/object lists, object reads, exports and Demo plan routes by backend role checks. Revoked bindings are never silently reactivated by seed. There is no patient self-registration, real identity binding or published clinical plan/video. `DEMO-V2-13` later adds synthetic patient fact-report writing; see its separate contract below.

`DEMO-V2-12` adds only a versioned `SYNTHETIC_PROCESS_ONLY` test card. The patient response contains `{study_code, publication}`; `publication` is null unless the latest event is `published` and current simulated consent is granted. The card contains version, state, fixed non-actionable message and `video_status=awaiting_review`; it contains no action list, dose, video URL or clinician-confirmed plan. Publishing requires an active binding and current simulated consent; withdrawing remains possible after consent changes. A stale `expected_version` returns 409. See [ADR-0016](../decisions/0016-synthetic-patient-publication-card.md).

`DEMO-V2-15` adds assigned-clinician `GET /api/v1/participants/{id}/demo-patient-card-options` with two fixed non-actionable `{code,title}` choices. `POST .../demo-patient-publications` optionally accepts a whitelisted `card_code` and requires `selection_confirmed=true` when a code is selected; the original no-code request retains the legacy fixed-card behavior. Unknown codes, extra training/video fields and selected cards without confirmation return 422. Publication/history/patient-home views include nullable `card_code` and the immutable event `card_title`; old rows display the legacy title. A withdrawal carries forward the prior card snapshot. No video URL or clinical content is accepted. See [ADR-0022](../decisions/0022-selectable-synthetic-patient-cards.md).

`DEMO-V2-17` adds a read-only publication readiness snapshot for an assigned clinician. The three booleans describe only current simulated consent and active synthetic patient binding; `can_publish` is their conjunction, not a clinical approval or guarantee of a future POST. The UI distinguishes a failed read from a false prerequisite and offers a full-page recheck after recording consent. Publish still rechecks the original server-side gates; withdrawal remains available when the prerequisites are false.

`DEMO-V2-13` adds synthetic-only `GET/POST /api/v1/patient/reports`, `POST /api/v1/patient/reports/{report_id}` and assigned-staff `GET /api/v1/participants/{id}/patient-reports`. Reads return all revisions (empty means unknown). Writes require active patient binding, current simulated consent, CSRF, idempotency key and `expected_revision` (0 for new, current revision for correction); a correction needs a `SYN-` reason, stale versions return 409. The body has `observed_at` (timezone-aware), `activity_state=performed|not_performed|unknown`, optional `actual_minutes` only when performed, `discomfort_state=reported|none|unknown`, and `discomfort_note` only when reported. Responses include `report_id`, revision, actor and timestamps. No completion, risk category, notification or clinical action is inferred. See generated [OpenAPI](../../backend/openapi.json) and [ADR-0017](../decisions/0017-synthetic-patient-self-report.md).

`REAL-01E0` adds assigned-staff `GET/POST /api/v1/participants/{id}/cycles` and `POST /api/v1/cycles/{cycle_id}/visits[/{visit_id}]`. Create/revise writes require current simulated consent, CSRF, idempotency key, expected revision and synthetic correction reason. Link IDs are checked against the same participant. GET returns every visit revision under each manually named cycle; no visit date, protocol schedule or outcome is inferred. The object page uses this API and reloads from PostgreSQL. See generated [OpenAPI](../../backend/openapi.json) and [ADR-0018](../decisions/0018-manual-synthetic-cycle-grouping.md).

`ENG-02C` adds no API route or schema. The object page joins the existing participant-scoped cycle links with the separately authorized `training-timeline` response to show each linked observed session's current state, actual minutes and latest feedback/RPE. If the timeline is unavailable or a linked ID is missing, the page reports unavailable detail rather than inventing an observation. Prior visit revisions remain in the cycle response; this join is not a frozen visit-time result.

`REAL-01B0` keeps `GET/POST /api/v1/participants/{id}/demo-profile` for current display fields and initial create. New `GET /api/v1/participants/{id}/demo-profile/revisions` returns `{participant_id,current_revision,records}` (empty records means unrecorded, a failed read is not empty). `POST .../demo-profile/revisions` submits a full age/sex/assistance/note snapshot plus `expected_revision` and a `SYN-` `change_reason`; it requires the existing staff write scope, CSRF and idempotency key. Stale/unchanged writes return 409. Old initial rows without creator metadata appear as `legacy_initial` with null actor/time; new writes carry actor/time. The existing initial row is never updated. See [ADR-0020](../decisions/0020-synthetic-profile-revisions.md).

These are synthetic-only demo routes. All intake and assessment writes require a matching `X-CSRF-Token` and `Idempotency-Key` (16–128 ASCII letters/digits/`._-`). Repeating a key with the same body returns the same record; using it with another body returns 409. Corrections append a record and require a `SYN-` change reason. Consent `granted` is only a simulated staff entry, not a verified signature or ethics approval. Screening returns `not_assessed` with no entries and `needs_review` with any entries; it never concludes safe/eligible. S6-01 adds only the server-guarded Next page `/participants/{id}/pose-demo` with a browser-local synthetic SVG preview; photo collection stays unavailable even when `photo_scope=true`, and there is no image API. Assessments accept only `baseline`/`revisit`, manual `sppb_total` in points, and protocol marker `SYN-MANUAL-V1`. Valid values are integer 0–12 plus timezone-aware `performed_at`; missing is null value plus reason and no measurement time; invalid can retain a raw value with a reason. An initial unrecorded draft cannot be confirmed. Measurement corrections need a `SYN-` reason. The expected revision yields 409 on stale writes, and all revisions retain actor and UTC time. There is no clinical item scoring, eligibility or advice endpoint. No identity mapping or real patient creation exists; the separate single-object Demo CSV route above does not authorize real-data export. See generated [OpenAPI](../../backend/openapi.json).

ENG-02A trend response is `{participant_id, entries}` ordered by assessment `created_at` and ID. Each entry has `assessment_id`, `visit_kind`, `created_at`, `current` (latest revision, including a pending draft) and `latest_confirmed` (most recent confirmed revision or `null`). The UI charts only `latest_confirmed` with `validity=valid` and non-null total; a later draft is shown separately. Missing, invalid and unconfirmed entries have no plotted value. This is descriptive history without a cycle schedule, clinical grade, efficacy label or result aggregation. A failed read is not an empty `entries` array.

| Method and path | Authorized purpose | Critical behavior |
|---|---|---|
| POST `/auth/login` | staff | secure HttpOnly cookie, rate limit, safe error |
| POST `/auth/logout` | staff | revoke session |
| GET/POST `/participants` | assigned staff | implemented synthetic coded list/create; real enrollment still future |
| PATCH `/participants/{id}` | assigned staff | future scoped update and optimistic version checks |
| POST `/participants/{id}/screenings` | assigned clinician/assistant | implemented synthetic tri-state; no clinical item or safety decision |
| POST `/assessments` | clinician/assistant | implemented synthetic manual-total baseline/revisit draft |
| PUT `/assessments/{id}/measurements` | clinician/assistant | implemented append-only SPPB total, validity and missingness |
| POST `/assessments/{id}/confirm` | clinician/clinical approver | implemented immutable confirmed revision |
| POST `/assessments/{id}/grade-candidates` | clinician | published rule candidate only |
| POST `/grading-results/{id}/review` | clinician | approve/revise/reject + reason |
| POST `/training-sessions` | staff | future protocol-bound training plan/version; D0 observation endpoint above does not publish a plan |
| POST `/training-sessions/{id}/events` | staff | future clinically reviewed event workflow; D0 uses participant-scoped fact reports above |
| GET `/participants/{id}/timeline` | staff | longitudinal authorized view |
| GET `/cycles` | staff | planned visits and outcomes |
| POST `/cycles/{id}/freeze` | data manager | audited immutable snapshot |
| POST `/research/exports` | approved analyst | de-identified CSV, audited access |
| POST `/optimization-runs` | ML/data manager | snapshot + target + experiment version |
| GET `/optimization-runs/{id}` | ML/clinical | evaluation report; no silent deployment |
| POST `/model-versions/{id}/review` | approved clinical/data reviewers | explicit approvals and rollback route |
| POST `/assessments/{id}/images` | image-authorized staff | future proposal only; absent until ethics, consent, storage and retention approvals |

## REAL-01D0 observation payload

REAL-01F0 CSV columns are enumerated in [DATA_DICTIONARY](../data/DATA_DICTIONARY.md). A download is a live query, not a frozen cycle snapshot. The SHA-256 verifies only emitted UTF-8 bytes. Missing numeric values are empty CSV cells; an observed zero remains `0`. Historical revisions remain separate rows, with `parent_id` and `revision_no`. Free text, names, contact details, staff email and passwords are omitted. The endpoint is unavailable under the Research profile.

Session POST: `{"session_at":"2026-10-01T01:30:00Z","action_label":"SYN-OBSERVED-ACTION","actual_minutes":0,"completion_status":"interrupted","notes":null}`. `actual_minutes=null` means unknown; `0` is an observed zero. Feedback PUT: `{"expected_revision":0,"state":"missing","missing_reason":"interrupted"}` or `{"expected_revision":0,"state":"recorded","rpe":6,"fatigue":"SYN-OBSERVED"}`. A correction sends `expected_revision=1` plus `change_reason`; 409 on stale revision. RPE is an input domain from the PRD, not an efficacy or safety judgment. Event POST uses `event_at`, optional `session_id`, and required factual `description`. All writes need CSRF and idempotency; role plus study and participant assignments are checked server-side.

## Future protocol-bound training feedback example (not the D0 endpoint)
```json
{
  "session_id": "<uuid>",
  "revision_reason": "initial_entry",
  "borg_rpe": 12,
  "actual_minutes": 16,
  "completion_status": "partial",
  "support_type": "chair_supported",
  "symptoms": ["none"],
  "difficulty": "moderate",
  "missing": {},
  "recorded_source": "clinician_interview"
}
```
`<uuid>` is a placeholder, not an actual identifier. Symptoms `none` cannot co-exist with symptom codes. Actual minutes can also live on the session model; a transaction must keep these consistent or choose one authoritative field in implementation.

## Idempotency, concurrency and error handling
- POST writes involving sessions/events require `Idempotency-Key`; enforce a uniqueness scope by actor + route + key.
- `If-Match` or explicit revision required on sensitive changes; 409 on conflict.
- 401 no login, 403 out of scope, 422 invalid/unknown medical input, 409 conflict, 423 locked snapshot, 503 dependency unavailable.
- Audit actor, timestamp, object version and reason for clinical modifications and exports.

## Synthetic staff administration (REAL-01A engineering subset)

Only an authenticated `admin` in the Demo profile may call `GET /api/v1/admin/scope` and `GET /api/v1/admin/staff`. These return synthetic study/object codes and synthetic staff role, active state and assignment IDs; they do not return passwords. `POST /api/v1/admin/staff` creates a `demo-…@example.org` staff account (clinician, clinical approver, research assistant or analyst). `POST /api/v1/admin/staff/{id}` changes role or active state with `expected_role` and `expected_active`. `POST /api/v1/admin/staff/{id}/assignments` grants/revokes a `SYN-` study or object with `expected_assigned`. Object grant requires study grant. Study revoke also removes its object grants. All writes require CSRF and `Idempotency-Key`; stale state is 409. Deactivation and role change revoke sessions. Real identities, patient/admin creation and Research import are unavailable. See [ADR-0019](../decisions/0019-opt-in-synthetic-staff-admin.md).

## API documentation generation
Once backend exists, commit its OpenAPI spec export and compare to this contract in CI. Amend this file deliberately whenever a public endpoint changes.

## DEMO-V2 synthetic display and training API (implemented)

All endpoints use the existing staff session and server-side study/participant scope; writes require CSRF. `APP_PROFILE=research` still rejects business access. These are `DEMO_ONLY` display records, not FR-004/005 clinical publication.

| Method/path | Meaning |
|---|---|
| `POST /api/v1/participants/{id}/demo-profile` / `GET .../demo-profile` | Create once/read optional synthetic `age`, `sex`, `needs_assistance`, `note`; conflicting second create 409 |
| `GET /api/v1/participants/{id}/demo-plan` | Latest confirmed assessment revision, persisted `demo-rule-v1` result/evidence, current run and planned actions; no confirmed assessment → `grade:null` |
| `GET /api/v1/demo-actions` | Enabled marked `DEMO_ONLY` action cards from PostgreSQL |
| `POST /api/v1/participants/{id}/demo-runs` | `{}` with `Idempotency-Key`; replays or an existing active run return same run; only I/II/III with actions and current simulated consent |
| `GET /api/v1/demo-runs/{runId}` | Persisted run state, scoped to participant |
| `POST /api/v1/demo-runs/{runId}/step` | `{expected_status,action}`; pause/resume/next/previous; stale state 409 |
| `POST /api/v1/demo-runs/{runId}/end` | `{actual_minutes,completion_status,notes?,completed_action_ids?}`; actual completed IDs must belong to this run, null means unknown; creates one original `training_sessions` observation and moves to `awaiting_feedback`; same payload repeat returns same record, differing repeat 409 |
| `POST /api/v1/demo-runs/{runId}/complete` | `{}`; requires existing `training_feedback_revisions` row for linked session; repeated completion returns same run |
| `POST /api/v1/demo-runs/{runId}/stop` | `{}`; persists `stopped` plus interrupted observation with unknown actual minutes; feedback/event can be added through existing endpoints |

Assessment confirmation (`POST /assessments/{id}/confirm`) additionally persists one `demo_grade_results` per confirmed revision. Existing assessment/training response shapes and endpoints remain valid. The generated OpenAPI snapshot is `backend/openapi.json`.

REAL-01C1 Demo 合成子集：GET/POST `/api/v1/participants/{id}/manual-observations`，POST `.../{observation_id}` 追加更正。快照含固定指标/单位、十进制字符串、有效性/缺失原因、时间/侧别/说明，服务端记录来源/操作者/时间；更正需预期版本与 SYN 原因。当前模拟同意、对象范围、CSRF 和幂等必需；不触发 SPPB 分级。REAL-01F1 已将结构化观察及修订纳入单对象 Demo CSV，说明文字仍排除；真实数据与临床使用未批准。

## 2026-11-25 DEMO-V2-44 页面组织说明

患者四步导航仅改变展示，不新增端点、字段或授权。`GET /patient/me` 与现有患者自报接口继续按服务端本人范围执行；步骤切换不调用训练或写入接口。反馈仍为独立事实记录，不得假定已有任务/训练会话关联。

## DEMO-V2-45 本机试播媒体（Next.js路由）

`GET /api/local-teaching/{file}`：仅显式开启的本机试播；`file` 必须是清单内 `teaching-NN.mp4` 或 `.jpg`。每次验证患者会话和当前本人绑定（后台Demo边界仍生效），不检查正式发布，因为这是独立的本机开发素材试播，不得作为正式发布接口使用。默认关闭404、未登录401、非患者/绑定失效403、服务不可用503、文件或路径不可用404、无效字节区间416。支持200/206与Content-Range，private/no-store，防止目录穿越与越界符号链接；无上传和写入接口。

## DEMO-V2-46 本机摄像头准备

不增加后端API、媒体上传或数据字段。浏览器仅在用户点击后调用getUserMedia({audio:false,video:...})，流停留在video.srcObject和组件内存，不进入训练/反馈请求、日志或持久化。本人页面原服务端授权不变。切步/页面退出/标签隐藏停止所有轨道。后续训练/C组复用前仍需约定流所有权与任务/会话标识，不能将预览状态当成训练完成。

## DEMO-V2-47 反馈客户端失败处理

无端点/字段/授权变更。postIntake增加可选AbortSignal，既有调用行为不变；患者表单在15秒后停止等待，不能据此判断服务器是否提交。同内容重试保持原Idempotency-Key和请求体；内容改变或用户明确采用新更正版本才使用新键。409需重新读取并明确选择最新版本后再以新expected_revision提交；不自动重写或提交。客户端草稿和幂等键仅在当前页面内保留，不能承诺跨刷新重试去重。

## DEMO-V2-43 离开保护说明

不增加端点或字段。LogoutButton接受可选客户端确认/成功回调，仅患者页配置未保存保护：取消确认时不发送POST /auth/logout，退出失败保留保护，成功响应后解除再跳转登录。工作人员原调用行为不变。草稿只留当前组件状态，确认离开不等于服务器取消已发出的保存请求，原请求幂等和超时不确定性语义保持不变。

## A-02 合成反馈复核（0018）

- `GET /api/v1/participants/{participant_id}/patient-report-reviews`：READ_ROLES + study/object scope，返回全部复核历史；失败不能当作空列表。
- `POST` 同路径：clinician / research_assistant，Demo、SYN 编号、当前模拟同意、CSRF、Idempotency-Key、对象锁；只允许已关联发布的当前反馈修订。
- 输入：`report_revision_id` UUID、`expected_review_no` 非负严格整数、`result=reviewed|unable`、`note` 去首尾空白后 1–500 字；拒绝额外字段。
- 输出：id、report_revision_id、review_no、result、note、recorded_by UUID、recorded_at UTC。新建返回 201；相同幂等请求返回原记录；键复用不同内容、复核版本变化、旧反馈修订或无任务关联返回 409；无权限/跨对象返回 403；格式错误 422。
- 源反馈与复核共享对象写锁；先校验权限，再检查幂等收据，再检查当前版本，已提交操作可在反馈更正后安全重试。撤回发布不抹去既有事实，仍可复核当前反馈；模拟同意撤回后只读。
- 无更新/删除路由，不修改患者事实或分析；不返回给患者、不进入既有 CSV 自由文本导出；审计只记操作与编码对象。

## DEMO-V2-48 合并后的患者客户端

此前“四步未关联任务”的描述仅对应旧检查点。现沿用团队0016/0017的 `publication_version` / `pose_summary` 与0018医护复核合同，无新增后端端点或字段。关联和摘要均需主动确认；发布版改变后旧摘要失效、关联需重选。请求体实际改变时更换幂等键，未改内容的失败重试保持原键，包括暂去更正其他记录再返回。摄像头位于第三步，切步/标签隐藏/页面退出释放；计数不代表训练完成、评分或安全结论。

## 临床 AI 工作台增量（0025，2026-11-26）

所有路径带 `/api/v1`。研究及对象权限由服务端验证；写请求要求会话、CSRF 和 Idempotency-Key。编辑参数/变更/训练/评测限 clinician、clinical_approver，research_assistant 可按对象生成决策。当前只允许 SYN 对象并在写入/患者读取时检查当前合成同意。

| 接口 | 行为 |
|---|---|
| GET /studies/{id}/clinical-ai | 参数历史、实验摘要、当前策略、变更 revision；摘要无原始对象快照 |
| POST /studies/{id}/clinical-policies | expected_revision/config/reason；追加不可变版本，草稿允许null，409防止旧版本覆盖 |
| POST /studies/{id}/clinical-changes | expected_revision/operation/reason，policy_id/decision_id/experiment_id恰一；策略/模型activate，方案/评测publish，withdraw追加撤回 |
| GET/POST /participants/{id}/clinical-decisions | 读取历史/生成；policy_id + 确认assessment_revision_id或pose_analysis_id恰一、flags三态、可选experiment_id、model_mode默认shadow或rank |
| POST /clinical-decisions/{id}/overrides | template_code、完整doses数值字典、reason；仅限当前策略允许的模板及边界，追加人工子记录并发布 |
| POST /studies/{id}/clinical-models | pairs基线/复评revision，可选decision_id/training_session_id；horizon_days必填，tolerance_days/seed/alpha/split；冻结DB来源并训练，至少3对象 |
| POST /studies/{id}/clinical-evaluations | title/reference_method/items；每对象一次独立参考：decision_id+grade，measurement_id+seconds，或decision_id+template_code+doses（unit/value）；一报告一任务，支持scenario |
| GET /clinical-experiments/{id} | 冻结输入与完整版本；逐对象再次校验权限 |
| GET /studies/{id}/clinical-performance | 只读已发布报告及实际指标，无预设准确率 |
| GET /patient/clinical-plan | 仅绑定本人当前有效发布快照；撤回/过期来源返回plan:null，读取失败不能解释为无方案 |

创建返回201；越权403、旧版本/状态409、配置/来源/时窗或独立参考错误422。Study→Participant锁顺序使版本与发布串行。策略或模型失效、原评估被更正时不再向患者提供旧卡；新评估未知/冲突追加withdraw。幂等重放不新增决策；客户端完整操作成功后的新操作改用新键。完整模型及严格JSON schema见 `backend/openapi.json` 和[工作台](../product/CLINICAL_AI_WORKBENCH.md)。
## DEMO-V2-72 客户端步骤衔接

不增加API/字段/迁移：本机教学ended与明确跳过仅更新当前页步骤，受保护媒体路由逐次权限不变。未写入“已观看”“已完成”“训练已开始”等服务器状态；片段结束不意味着任务或临床准备合格。

## DEMO-V2-73 准备检测第一阶段

无API或数据库变更。准备页仅在原型开关与主动摄像头预览就绪时加载已有同源模型，不调用姿态保存/反馈/训练接口；检测结果仅当前组件状态，不返回到任务摘要。不新增上传或评分接口。

## DEMO-V2-73 准备语音

无API/字段变化。SpeechSynthesis仅播报固定准备状态，使用localService为true的中文声音；不读取或提交反馈、账号、训练摘要，不使用云端语音或麦克风，平台不支持时保持文字。

## DEMO-V2-73 具体取景引导

无API/数据库字段变化。镜像状态及具体取景分类仅存当前准备组件内存；不提交逐帧位置、语音或方向计数，也不加入训练摘要。镜像只影响显示与本机提示坐标映射。

## DEMO-V2-74 准备至训练设备流接续

无后端接口／schema变化。MediaStream与镜像只在患者当前组件内存接续，不提交设备ID、图像或准备计数。现有pose_summary仍仅来自手动开始后、显式结束的训练，并通过原反馈的主动关联及保存提交；步骤切换不写训练完成。

## DEMO-V2-75 训练后取景结果

无API或schema变化。明确结束的本机回调允许零采样用于说明数据不足；患者容器只向既有pose_summary传递整数合法且sample_count>0的计数，服务端约束保持。结果面板不自动提交／重算记录，不产生训练完成；只有既有保存响应成功才更新本页已保存状态。保存失败及重试沿用原CSRF／幂等契约。

## 2026-12-08 任务试播关联与后续AI提案

DEMO-V2-77只使用现有患者任务actions快照筛选本机试播；不改变video_status，不新增API或数据字段。DEMO-V2-78的[结果接入材料](../product/PATIENT-AI-INTEGRATION.md)为待确认提案，不能当作已可调用端点；现有pose_summary仍只接受三个计数。

2026-12-08：79～83无API／数据库字段变化；模型加载超时与网络连通提示仅客户端恢复行为。现有反馈CSRF、幂等、作用域及计数约束不变；双端只读验收不新增复核记录。
