# VACIF GALAXY HEROES 2026

Hệ thống sự kiện tương tác sân khấu trực tiếp theo phong cách **Galactic Command Center & Cinematic Stage Experience** (Futuristic Sci-Fi / Cosmic Universe).

## Tài liệu chính
- Lộ trình & Phân tích kiến trúc: [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md)
- Yêu cầu gốc (Master Prompt): [docs/MASTER-PROMPT.md](./docs/MASTER-PROMPT.md)
- Tài liệu UI/UX chuẩn: [UIUX_MASTER_PROMPT.md](./UIUX_MASTER_PROMPT.md)

## Cấu trúc Monorepo
- `apps/server` — Backend Node.js + TypeScript + Express + Socket.IO + JSON Storage Layer + Single-Admin Auth
- `apps/web` — Frontend React + TypeScript + Vite + Tailwind CSS v4 + Zustand + Lucide Icons
- `packages/types` — Shared domain types & enums
- `packages/validators` — Shared Zod schemas
- `packages/contracts` — REST API routes, Socket.IO events, Error codes & `StopChallengeEngine` contract
- `packages/shared-utils` — Shared pure utilities
- `storage/` — Runtime JSON storage (`data/`, `backups/`, `locks/`)
- `docker/` — Dockerfiles (`server.Dockerfile`, `web.Dockerfile`, `nginx.conf`) & `docker-compose.yml`

## Cài đặt & Khởi chạy (Phase 1 — Foundation)

```bash
# 1. Cài đặt dependencies
npm install

# 2. Tạo file .env từ mẫu (chỉnh ADMIN_INITIAL_PASSWORD & SESSION_SECRET)
cp .env.example .env

# 3. Build shared packages
npm run build:packages

# 4. Chạy song song Backend (4000) và Frontend (5173)
npm run dev
```

### Chạy riêng từng ứng dụng
```bash
npm run dev:server   # Backend tại http://localhost:4000
npm run dev:web      # Frontend tại http://localhost:5173
```

### Chạy bằng Docker Compose
```bash
docker compose up --build
```

## Tài khoản Admin mặc định (Development)
- Route đăng nhập: `http://localhost:5173/admin/login`
- Giá trị khởi tạo lấy từ biến môi trường `ADMIN_USERNAME` (mặc định `admin`) và `ADMIN_INITIAL_PASSWORD` (mặc định `VacifAdmin2026!` khi chạy dev nếu chưa cấu hình `.env`). Mật khẩu được băm bằng `scrypt` + random salt lưu tại `storage/data/admin.json`.

## Routes & API chính (Phase 1)
- Frontend:
  - `/admin/login` — Đăng nhập Galactic Commander
  - `/admin` — Command Center (đồng bộ dữ liệu thật từ Backend + Live 16:9 Stage Preview)
  - `/admin/{event,participants,missions,rewards,games,storyline,media,rankings,reports,settings}`
  - `/presentation/:eventCode` — Full-screen 16:9 Stage (ví dụ `/presentation/VACIF2026`)
- Backend REST API:
  - `GET /api/v1/health`
  - `GET /api/v1/system/state`
  - `GET /api/v1/presentation/:eventCode/snapshot`
  - `POST /api/v1/auth/login`
  - `GET /api/v1/auth/me`
  - `POST /api/v1/auth/logout` (Admin + CSRF)
  - `GET /api/v1/command-center/snapshot` (Admin)
  - `POST /api/v1/system/backup` (Admin + CSRF)

## Kiểm thử & Kiểm tra chất lượng

```bash
npm run build
npm run typecheck
npm run lint
npm run test
```
