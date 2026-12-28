# BUSINESS RULES — VACIF GALAXY HEROES 2026

> Tài liệu tổng hợp các quy tắc nghiệp vụ đã xác nhận (Phase 1 & Phase 2).

## 1. Tài khoản & Bảo mật
- Chỉ có **1 tài khoản Admin duy nhất** (không đăng ký, không phân quyền operator/player).
- Mật khẩu Admin được băm bằng `scrypt` + random salt lưu trong `storage/data/admin.json`.
- Session Admin dùng `HttpOnly` cookie + `x-csrf-token` header + sliding-window login rate limiter.
- Presentation không bao giờ nhận Admin token.

## 2. Người chơi & Triệu hồi (Participants)
- Mỗi người chơi chỉ có **1 lượt chơi chính thức**.
- Random người chơi thực hiện hoàn toàn tại Backend bằng `crypto.randomInt` với xác suất đồng đều trên tập người đủ điều kiện (`active === true && participationStatus === 'ELIGIBLE'`).
- Kết quả random được persist vào `participants.json`, `player-sessions.json`, `system-state.json` **trước khi** emit `event:hero_summoned`.
- Cấm xóa người chơi đã từng tham gia (`409 PARTICIPANT_ALREADY_PLAYED`).

## 3. Thử thách (Challenges)
- Người chơi trực tiếp chọn 1 thử thách trên Presentation trong scene `MISSION_SELECTION`.
- Không cho phép chọn lại hoặc chọn nhiều thử thách trong 1 lượt (`409 CHALLENGE_ALREADY_SELECTED`).
- Admin xác nhận hoàn thành thử thách để chuyển sang `GALACTIC_LOOT_SELECTION`.

## 4. Phần thưởng & Tồn kho (Rewards)
- Vòng đời bắt buộc: `AVAILABLE → RESERVED → REVEALED → AWARDED`.
- Không phân bổ quà theo thứ hạng; người chơi chọn trực tiếp từ quà còn hàng (`availableQuantity > 0`).
- Giữ tồn kho được tuần tự hoá trong global Command Bus lock, đảm bảo không bao giờ 2 lệnh đồng thời cùng giữ đơn vị quà cuối cùng.
- Phải qua trạng thái `REVEALED` trước khi Admin xác nhận `AWARDED`.

## 5. Emergency Pause (Confirmed Rule 1)
- Emergency Pause bảo toàn toàn bộ `currentScene`, `activePlayerSessionId`, `challengeId`, `rewardReservationId`, `stopChallengeResultId`, `miniGameSessionId`.
- Chặn mọi business command khác trong khi pause; giữ nguyên trạng thái pause qua backend restart; chỉ tiếp tục khi Admin chủ động gọi Resume.

## 6. Skip Scene Allowlist (Confirmed Rule 2)
- Chỉ cho phép skip scene có `skipAllowed: true` trong allowlist, không phải mandatory business scene, đủ preconditions, event đang `RUNNING` và `expectedStateVersion` khớp `stateVersion` hiện tại.

## 7. Mục còn BLOCKED (Chờ xác nhận trước Phase 5)
- **Q1 (`StopChallengeEngine`):** Công thức tính điểm, target value, dải giá trị, timeout, điều kiện hợp lệ và tiêu chí xử lý đồng hạng Top 3.
