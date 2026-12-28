# DEPLOYMENT GUIDE — VACIF GALAXY HEROES 2026

## 1. Yêu cầu môi trường Production
- Docker & Docker Compose v2 (hoặc Node.js >= 22 LTS).
- **Single-writer constraint:** JSON File Storage chỉ chạy **1 replica** backend (`server`) duy nhất gắn persistent volume `./storage:/app/storage`.
- Reverse proxy HTTPS (tham khảo `docker/Caddyfile`).

## 2. Cấu hình biến môi trường (`.env`)
Copy `.env.example` sang `.env` và bắt buộc thay đổi:
- `NODE_ENV=production`
- `SESSION_SECRET` (chuỗi ngẫu nhiên >= 32 ký tự)
- `ADMIN_INITIAL_PASSWORD` (mật khẩu mạnh)
- `CORS_ORIGIN` (domain HTTPS thực tế)

## 3. Build & Run với Docker Compose
```bash
docker compose up -d --build
```

## 4. Backup & Restore
- Tạo backup tự động (cron/scheduled):
  ```bash
  node scripts/backup.mjs daily
  ```
- Hoặc kích hoạt trực tiếp từ Admin Dashboard (`/admin/settings` → `Create Backup`).
- Khôi phục: dừng container `server`, copy các file `.json` từ bản backup vào `storage/data/`, khởi động lại `server` và kiểm tra `/api/v1/health`.

## 5. Production Smoke Test
1. `GET /api/v1/health` trả `200 OK` với `storage.ok: true`.
2. Đăng nhập `/admin/login` với tài khoản Admin.
3. Mở `/presentation/VACIF2026` ở màn hình 16:9, kiểm tra realtime connected indicator xanh và 3D Portal render mượt.
4. Thử `Emergency Pause` → xác nhận overlay hiện trên Presentation → `Resume` → xác nhận overlay đóng.
