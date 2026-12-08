# Frontend agent instructions
- Next.js App Router + strict TypeScript. Browser is untrusted; no client-only authorization checks.
- Chinese-first, accessible forms with validation, field units, missingness reasons and explicit draft/submitted/confirmed states.
- Never show unapproved AI suggestions as clinical decisions.
- All HTTP goes through `lib/api.ts` (`apiGet` server reads, `apiSend` CSRF + idempotent writes); domain clients live in `lib/`, shared UI in `components/`. Avoid duplicating grading/business logic in React.
- Test critical form branches, auth redirects and any emergency event entry that must work before the full form is completed.
- Read `docs/product/PRD.md`, `docs/api/API_CONTRACT.md`, `docs/testing/TEST_STRATEGY.md` before changes.

## DEMO-V2 interface
- Follow `docs/product/DESIGN_SYSTEM.md` (明亮医疗蓝: soft blue page, white rounded cards, one primary blue + gradient for the main action, gold only for grade/intensity chips, vermilion only for danger; Taiji mark is the brand emblem). Use the CSS tokens and `components/ui.tsx`; no heavy UI dependencies. Keep layouts mobile-first (44px targets) so they map to the WeChat mini-program. Every page should tell the user the next step; show unknown states explicitly.
- Use one calm, bright visual language across login, workspace, Demo training and the patient portal: generous spacing, gentle shadows, clear focus rings, responsive desktop-to-mobile layout (no horizontal overflow at 390px). Avoid dense HIS tables and decorative animation. Map enum codes to Chinese; never show raw codes to end users.
- Every click gives feedback: writes go through `apiSend`, which marks the pressed control busy, runs the top progress bar and posts a `role="status"` toast only after the server answers. Use `PendingButton`/`useAction` for new mutation buttons and `startNavigation()` before programmatic `router.push`. Toast text must not duplicate inline messages (e2e text selectors).
- Create participant → assessment; confirmed valid assessment → fetch server Demo grade → plan. Existing participant with grade opens plan; otherwise opens assessment. Plan has current mode/actions and a searchable, filterable action library with working details dialog.
- Training start, pause, resume, end, feedback and completion must use API responses and recover after refresh. Keep errors/unknown states explicit. Lint, typecheck, component tests, build and browser E2E are the target completion gates.
