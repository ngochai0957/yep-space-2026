# SECURITY — VACIF GALAXY HEROES 2026

1. **Single Admin Account:** Không có endpoint đăng ký tài khoản, không có vai trò phụ.
2. **Password Hashing:** `crypto.scrypt` (64-byte derived key) + random 16-byte salt + `crypto.timingSafeEqual`.
3. **Session & Cookies:** `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie `vacif_admin_session`.
4. **CSRF Protection:** Mọi lệnh thay đổi trạng thái của Admin yêu cầu header `x-csrf-token` khớp theo `timingSafeEqual`.
5. **Login Rate Limiting:** Sliding-window rate limiter chặn brute-force (`429 RATE_LIMITED`).
6. **Presentation Isolation:** Không bao giờ truyền Admin cookie/token sang Presentation; các endpoint Presentation chỉ đọc snapshot hoặc gửi command hợp lệ cho scene đang mở.
7. **HTTP Security Headers & Validation:** `helmet()`, CORS whitelist theo `CORS_ORIGIN`, Zod validation trên mọi input và JSON storage pre/post write.
8. **Audit Trail & Log Redaction:** `pino` redact `authorization`, `cookie`, `password`, `secret`; mọi thao tác quan trọng ghi vào `audit-logs.json`.
