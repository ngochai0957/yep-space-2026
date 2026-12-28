# STATE MACHINE — VACIF GALAXY HEROES 2026

> Đồng bộ trực tiếp với `apps/server/src/core/state-machine/event-state-machine.ts` và `apps/server/src/core/state-machine/skip-allowlist.ts`.

---

## 1. Event Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> READY
  DRAFT --> RUNNING
  DRAFT --> CANCELLED
  READY --> RUNNING
  READY --> CANCELLED
  RUNNING --> PAUSED : Emergency Pause / Pause
  PAUSED --> RUNNING : Admin Resume
  RUNNING --> COMPLETED : End Event
  PAUSED --> COMPLETED : End Event
  RUNNING --> CANCELLED
  PAUSED --> CANCELLED
```

## 2. Player Session State Machine

```text
SUMMONED -> ARRIVAL -> MISSION_SELECTION -> MISSION_EXECUTION -> MISSION_COMPLETED
  -> REWARD_SELECTION -> REWARD_RESERVED -> REWARD_REVEALED -> REWARD_AWARDED
  -> STOP_CHALLENGE_READY -> STOP_CHALLENGE_RUNNING -> STOP_CHALLENGE_COMPLETED
  -> RESULT_RECORDED -> COMPLETED
```

---

## 3. RULE 1 — Emergency Pause Overlay (Confirmed)

### Luồng thực thi phía Backend (`POST /api/v1/event/emergency-pause`)
1. Xác thực quyền Admin (`requireAdminAuth`) + CSRF (`requireCsrfToken`).
2. Kiểm tra idempotency theo `commandId`; từ chối duplicate Emergency Pause với `commandId` mới (`409 EMERGENCY_PAUSED`) để không ghi đè `previousEventStatus`.
3. Tạo và lưu `EmergencyPauseSnapshot` vào `storage/data/system-state.json`:
   - `previousEventStatus`, `preservedScene`, `preservedPlayerSessionId`, `preservedChallengeId`, `preservedRewardReservationId`, `preservedStopChallengeResultId`, `preservedMiniGameSessionId`.
4. Đặt `emergencyPaused = true`, `eventStatus = 'PAUSED'`, giữ nguyên `currentScene` và toàn bộ session/challenge/reward.
5. Tăng `stateVersion` và ghi `audit-logs.json`.
6. Phát Socket.IO `event:emergency_paused` và `event:state_updated`.

### Hành vi trên Presentation
- Hiển thị Emergency Pause overlay phủ lên scene hiện tại.
- Không điều hướng về Intro, không reset scene, không mất thông tin người chơi/nhiệm vụ/phần thưởng.
- Chặn toàn bộ tương tác nghiệp vụ; Backend cũng từ chối mọi command khác ngoài `Resume` với mã `409 EMERGENCY_PAUSED`.
- Không giải phóng reward reservation và không thay đổi kết quả game.

### Restart Recovery & Resume (`POST /api/v1/event/resume`)
- Nếu backend restart trong trạng thái `emergencyPaused = true`, hệ thống đọc lại từ `storage/data/system-state.json` và **giữ nguyên Emergency Pause**, tuyệt đối không tự động Resume.
- Khi Admin gọi Resume: Backend khôi phục `previousEventStatus` và `preservedScene`, đặt `emergencyPaused = false`, tăng `stateVersion`, rồi phát `event:resumed`.

---

## 4. RULE 2 — Skip Scene Allowlist (Confirmed)

Backend bắt buộc kiểm tra đủ 5 điều kiện trong `validateSkipSceneCommand`:
1. `expectedStateVersion === currentState.stateVersion` → nếu lệch: `409 STALE_STATE_VERSION`.
2. `eventStatus === 'RUNNING'` và `emergencyPaused === false` → nếu sai: `409 EMERGENCY_PAUSED` hoặc `409 INVALID_STATE_TRANSITION`.
3. Scene không phải `mandatoryBusinessScene` → nếu là mandatory: `409 MANDATORY_SCENE_SKIP_FORBIDDEN`.
4. Scene nằm trong allowlist (`skipAllowed === true` và có `nextSceneId`) → nếu không: `409 SKIP_NOT_ALLOWED`.
5. Toàn bộ `requiredPreconditions` phải đạt → nếu thiếu: `409 PRECONDITION_NOT_MET`.

### Bảng cấu hình Allowlist chính thức

| Scene ID | `skipAllowed` | `mandatoryBusinessScene` | `requiredPreconditions` | `nextSceneId` |
| --- | :---: | :---: | --- | --- |
| `MISSION_INITIALIZATION` | `true` | `false` | `EVENT_RUNNING`, `NO_ACTIVE_PLAYER_SESSION` | `HERO_SUMMONING` |
| `HERO_SUMMONING` | `false` | `true` | — | `null` |
| `HERO_ARRIVAL` | `true` | `false` | `EVENT_RUNNING`, `ACTIVE_PLAYER_SUMMONED` | `MISSION_SELECTION` |
| `MISSION_SELECTION` | `false` | `true` | — | `null` |
| `MISSION_EXECUTION` | `false` | `true` | — | `null` |
| `GALACTIC_LOOT_SELECTION` | `false` | `true` | — | `null` |
| `REWARD_REVEAL` | `false` | `true` | — | `null` |
| `STOP_CHALLENGE` | `false` | `true` | — | `null` |
| `HERO_RESULT` | `false` | `true` | — | `null` |
| `NEXT_HERO` | `false` | `false` | — | `null` |
| `GALACTIC_RANKING` | `false` | `true` | — | `null` |
| `MINI_GAME_ARENA` | `true` | `false` | `EVENT_RUNNING` | `EVENT_FINALE` |
| `EVENT_FINALE` | `false` | `false` | — | `null` |
