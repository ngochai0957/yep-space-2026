# GAME ENGINE — VACIF GALAXY HEROES 2026

## 1. StopChallengeEngine (`apps/server/src/core/scoring-engine/stop-challenge-engine.ts`)
- Thiết kế dạng interface độc lập (`StopChallengeEngine` trong `@vacif/contracts`), có thể thay thế hoặc điều chỉnh thông số mà không ảnh hưởng các module khác.
- Cấu hình mặc định đang kích hoạt: **`ENERGY_REACTOR_PRECISION_v1`** (`ConfigurableStopChallengeEngine`):
  - **Target:** `10.000s` (`10,000 ms`)
  - **Dải giá trị:** `0.000s` → `20.000s` (Timeout: `20,000 ms`)
  - **Nguồn dữ liệu:** `serverElapsedMs` đo hoàn toàn tại Backend (tuyệt đối không dùng animation frontend để quyết định kết quả).
  - **Công thức điểm:**
    - `isValid = serverElapsedMs > 0 && serverElapsedMs <= 20_000`
    - `deltaMs = |serverElapsedMs - 10_000|`
    - `score = isValid ? max(0, 10_000 - deltaMs) : 0`
  - **Đồng hạng (Tie-breaker):** Điểm `score` cao hơn → thời điểm `stoppedAt` sớm hơn.
- Chống gửi trùng lệnh `Stop`: sau khi `finalized === true`, mọi lệnh `Stop` tiếp theo bị từ chối `409`.
- Bị khoá hoàn toàn trong trạng thái **Emergency Pause** (`409 EMERGENCY_PAUSED`).

## 2. Global Top 3 Ranking (`apps/server/src/core/scoring-engine/ranking-engine.ts`)
- `computeGlobalTop3()` chỉ đọc các bản ghi `finalized && isValid` trong `stop-challenge-results.json`.
- Không tách theo vòng/nhóm; tuyệt đối không cộng điểm từ Mini-Games.

## 3. Independent Mini-Games Framework (`apps/server/src/core/game-engine/mini-game-service.ts`)
- Lưu trữ riêng trong `mini-games.json` và `mini-game-sessions.json`.
- Bảng xếp hạng độc lập theo từng `miniGameId`.
