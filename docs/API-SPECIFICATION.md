# API SPECIFICATION — VACIF GALAXY HEROES 2026

Base URL: `/api/v1`  
Mọi response thành công trả về `{ ok: true, data, meta }`. Mọi lỗi trả về `{ ok: false, error: { code, message, details? }, meta }`.

## 1. Public & Presentation Read Endpoints
| Method | Endpoint | Mô tả |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Kiểm tra sức khoẻ API, JSON Storage, pending journal, Socket.IO stats |
| `GET` | `/api/v1/system/state` | Đọc `SystemStateRecord` hiện tại |
| `GET` | `/api/v1/presentation/:eventCode/snapshot` | Snapshot đồng bộ cho Presentation (bao gồm `emergencyPaused`, scene, active hero/mission/reward) |

## 2. Presentation Stage Interaction Endpoints (Guarded by Scene, Session & Emergency Pause)
| Method | Endpoint | Body | Mô tả |
| --- | --- | --- | --- |
| `POST` | `/api/v1/presentation/:eventCode/challenge/select` | `{ commandId, challengeId }` | Người chơi chọn thử thách (1 lần/lượt) |
| `POST` | `/api/v1/presentation/:eventCode/reward/reserve` | `{ commandId, rewardId }` | Người chơi giữ phần thưởng (`AVAILABLE → RESERVED`, atomic stock lock) |

## 3. Admin Authentication Endpoints
| Method | Endpoint | Auth / CSRF | Mô tả |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Đăng nhập Admin, cấp HttpOnly cookie + CSRF token |
| `GET` | `/api/v1/auth/me` | Admin | Lấy thông tin phiên Admin & CSRF token |
| `POST` | `/api/v1/auth/logout` | Admin + CSRF | Huỷ phiên & xoá cookie |

## 4. Admin Operations, Event Lifecycle & Storyline
| Method | Endpoint | Auth / CSRF | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/v1/command-center/snapshot` | Admin | Dữ liệu tổng hợp Command Center (metrics, health, audit logs, skip allowlist) |
| `POST` | `/api/v1/system/backup` | Admin + CSRF | Tạo bản sao lưu toàn bộ JSON storage |
| `GET` | `/api/v1/storyline/skip-allowlist` | Admin | Danh sách quy tắc Skip Scene |
| `POST` | `/api/v1/event/start` | Admin + CSRF | Bắt đầu sự kiện (`DRAFT/READY → RUNNING`) |
| `POST` | `/api/v1/event/emergency-pause` | Admin + CSRF | Kích hoạt Emergency Pause (Rule 1), lưu snapshot & emit `event:emergency_paused` |
| `POST` | `/api/v1/event/resume` | Admin + CSRF | Khôi phục trạng thái trước khi pause & emit `event:resumed` |
| `POST` | `/api/v1/event/end` | Admin + CSRF | Kết thúc sự kiện (`→ COMPLETED`, `EVENT_FINALE`) |
| `POST` | `/api/v1/storyline/continue` | Admin + CSRF | Chuyển tiếp scene theo State Machine |
| `POST` | `/api/v1/storyline/skip` | Admin + CSRF | Skip scene theo Allowlist 5 bước kiểm tra (Rule 2, bắt buộc `expectedStateVersion`) |

## 5. Admin Domain CRUD & Stage Actions
| Method | Endpoint | Auth / CSRF | Mô tả |
| --- | --- | --- | --- |
| `GET / POST` | `/api/v1/participants` | Admin (+CSRF) | Danh sách / Tạo người chơi |
| `PATCH / DELETE` | `/api/v1/participants/:id` | Admin + CSRF | Cập nhật / Xoá (cấm xoá người đã chơi) |
| `POST` | `/api/v1/participants/summon` | Admin + CSRF | Random đồng đều & triệu hồi người chơi tiếp theo |
| `GET` | `/api/v1/player-sessions` | Admin | Danh sách các phiên chơi |
| `GET / POST / PATCH` | `/api/v1/challenges`, `/api/v1/challenges/:id` | Admin (+CSRF) | CRUD thử thách |
| `POST` | `/api/v1/challenges/complete` | Admin + CSRF | Admin xác nhận hoàn thành thử thách |
| `GET / POST` | `/api/v1/rewards` | Admin (+CSRF) | Danh sách / Tạo phần thưởng & tồn kho |
| `GET` | `/api/v1/rewards/reservations` | Admin | Lịch sử giữ & trao quà |
| `POST` | `/api/v1/rewards/reveal` | Admin + CSRF | Chuyển `RESERVED → REVEALED` |
| `POST` | `/api/v1/rewards/award` | Admin + CSRF | Admin xác nhận trao quà (`REVEALED → AWARDED`) |

## 6. Socket.IO Events
- **Client → Server:** `admin:join`, `presentation:join` (`{ eventCode }`)
- **Server → Client:** `system:connected`, `system:telemetry`, `event:state_snapshot`, `event:state_updated`, `event:emergency_paused`, `event:resumed`, `event:scene_changed`, `event:hero_summoned`, `event:challenge_selected`, `event:reward_reserved`, `event:reward_revealed`, `event:reward_awarded`, `system:error`.
