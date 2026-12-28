# TEST PLAN — VACIF GALAXY HEROES 2026

## 1. Automated Test Suites (Vitest + Supertest)

| File | Phạm vi kiểm thử | Trạng thái |
| --- | --- | --- |
| `apps/server/tests/json-storage.test.ts` | Atomic write, `dataVersion`, 15 concurrent updates serialization, pre-write Zod rejection, backup, journal crash recovery | PASS (5 tests) |
| `apps/server/tests/health.test.ts` | `/api/v1/health`, `/api/v1/system/state`, structured 404 | PASS (3 tests) |
| `apps/server/tests/auth.test.ts` | 401 guard, single-Admin HttpOnly cookie login, CSRF enforcement (403/200), backup, logout, login rate limiting (429), read-only presentation snapshot | PASS (4 tests) |
| `apps/server/tests/emergency-pause.test.ts` | Rule 1: Pause thành công + `event:emergency_paused`, Presentation overlay snapshot, bảo toàn player session/challenge/reward reservation, chặn command khi pause, duplicate pause (same & new `commandId`), **backend restart giữ nguyên Emergency Pause**, Resume khôi phục đúng scene + `event:resumed` | PASS |
| `apps/server/tests/skip-scene.test.ts` | Rule 2: Skip trong allowlist thành công, skip ngoài allowlist bị từ chối (`SKIP_NOT_ALLOWED`), skip mandatory business scene bị từ chối (`MANDATORY_SCENE_SKIP_FORBIDDEN`), preconditions chưa đạt bị từ chối (`PRECONDITION_NOT_MET`), duplicate skip idempotent, stale `expectedStateVersion` bị từ chối (`STALE_STATE_VERSION`) | PASS |
| `apps/server/tests/phase2-domain.test.ts` | Single-turn summoning, cấm xoá người đã chơi, challenge selection, **last-unit reward reservation race condition (2 concurrent requests → 1x 200, 1x 409)**, `RESERVED → REVEALED → AWARDED` guard | PASS |

## 2. Commands chạy kiểm thử
```bash
npm run build
npm run typecheck
npm run lint
npm run test
```
