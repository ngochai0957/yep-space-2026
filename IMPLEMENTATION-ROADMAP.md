# IMPLEMENTATION ROADMAP — VACIF GALAXY HEROES 2026

> **Nguồn yêu cầu gốc:** [docs/MASTER-PROMPT.md](./docs/MASTER-PROMPT.md) (đã được lưu nguyên bản để đối chiếu).
> **Trạng thái hiện tại:** Khởi tạo **Phase 1 — Foundation** (chưa triển khai 3D phức tạp).

---

## 1. Phân tích tổng quan hệ thống

**VACIF GALAXY HEROES 2026** là hệ thống sự kiện tương tác sân khấu trực tiếp theo phong cách *Futuristic Sci-Fi / Cosmic Universe / Superhero*, gồm hai bề mặt chính đồng bộ realtime qua **Socket.IO** trên một **Backend duy nhất (Single Source of Truth)**:

1. **Admin Dashboard (`/admin`) — Galactic Command Center:** Trung tâm điều khiển toàn bộ chương trình, quản lý người chơi, thử thách, kho quà, storyline, mini-games, media, báo cáo và sao lưu.
2. **Presentation (`/presentation/:eventCode`) — Full-screen Stage Experience (16:9):** Màn hình trình chiếu không menu/sidebar, hỗ trợ tương tác trực tiếp bằng chuột của người chơi trên sân khấu ở các bước được phép, tự động reconnect + resync snapshot từ REST API khi mất mạng.

### Nguyên tắc kiến trúc cốt lõi
- **Backend là nguồn chân lý duy nhất** về dữ liệu, trạng thái sự kiện, trạng thái lượt chơi, random người chơi và tồn kho phần thưởng.
- **Persist-before-broadcast:** Mọi thao tác nghiệp vụ quan trọng phải được validate, ghi an toàn vào JSON Storage (atomic write + lock + journal) và tăng `stateVersion` **trước khi** phát sự kiện Socket.IO.
- **Idempotency:** Mọi command quan trọng phải có `commandId` / idempotency key để chống gửi trùng.
- **Không hardcode nghiệp vụ / không mock data làm production.**
- **Repository abstraction:** Tách lớp `StorageRepository` để có thể thay JSON File Storage bằng Database (PostgreSQL/SQLite) trong tương lai mà không đổi business logic.

---

## 2. Danh sách Module

### 2.1. Shared Packages (`packages/`)
| Package | Vai trò |
| --- | --- |
| `@vacif/types` | Domain entities, enums (`EventStatus`, `PlayerSessionStatus`, `RewardStatus`, `SceneCode`), API envelopes, Socket event payloads. |
| `@vacif/validators` | Zod schemas cho input validation, command payloads, JSON storage document envelopes, env config. |
| `@vacif/contracts` | REST API route constants, Socket.IO event names, Error codes, Command types, `StopChallengeEngine` interface contract. |
| `@vacif/shared-utils` | Helpers dùng chung (ID/commandId generator, ISO timestamp, safe JSON helpers, pagination/sorting utilities). |

### 2.2. Backend (`apps/server`)
- **Infrastructure (`src/infrastructure/`)**:
  - `json-storage`: Atomic write (`tmp` → `fsync` → `rename`), schema/version validation, pre/post write checks, repository interface.
  - `file-lock`: In-process mutex queue + OS lockfile (`.lock`) chống ghi đồng thời.
  - `transaction-journal`: Write-ahead journal (`journal.jsonl`) ghi nhận trạng thái `PENDING` → `COMMITTED` để phục hồi khi crash giữa chừng.
  - `backup`: Auto-backup có kiểm soát và restore verification.
  - `websocket`: Socket.IO server, room theo `eventCode`, short-lived Presentation connection token, snapshot resync.
  - `media-storage`: Abstraction cho Object Storage / CDN (S3/R2/Local dev adapter).
- **Core Engines (`src/core/`)**:
  - `state-machine`: Event State Machine & Player Session State Machine (tách riêng, kiểm soát transition hợp lệ).
  - `command-bus`: Xử lý command theo `commandId` (idempotency cache + audit log).
  - `event-engine`: Điều phối vòng đời sự kiện & đồng bộ scene.
  - `reward-engine`: Giữ tồn kho an toàn (`AVAILABLE → RESERVED → REVEALED → AWARDED`), chống race condition.
  - `scoring-engine`: Interface `StopChallengeEngine` (module độc lập, chờ công thức chính thức) & Global Top 3 calculator.
  - `game-engine`: Framework chạy Mini-games độc lập.
- **Domain Modules (`src/modules/`)**:
  - `auth` (Single Admin, Argon2id/bcrypt, HttpOnly Secure Cookie session, rate limit, CSRF)
  - `events`, `participants`, `challenges`, `rewards`, `stop-challenge`, `mini-games`, `storyline`, `media`, `rankings`, `reports`, `backup`.

### 2.3. Frontend (`apps/web`)
- **Admin Dashboard (`/admin`) — 11 Modules**:
  1. Command Center
  2. Event Configuration
  3. Participants (CRUD + CSV import/export)
  4. Challenges
  5. Rewards & Inventory
  6. Stop Challenge Management
  7. Mini-Games
  8. Storyline & Scene Management
  9. Media Library
  10. Reports & Statistics
  11. System Settings (Admin password, Backup/Restore, Health, Audit logs)
- **Presentation (`/presentation/:eventCode`) — 13 Scenes**:
  - Scene 01: `MISSION_INITIALIZATION`
  - Scene 02: `HERO_SUMMONING`
  - Scene 03: `HERO_ARRIVAL`
  - Scene 04: `MISSION_SELECTION`
  - Scene 05: `MISSION_EXECUTION`
  - Scene 06: `GALACTIC_LOOT_SELECTION`
  - Scene 07: `REWARD_REVEAL`
  - Scene 08: `STOP_CHALLENGE`
  - Scene 09: `HERO_RESULT`
  - Scene 10: `NEXT_HERO`
  - Scene 11: `GALACTIC_RANKING`
  - Scene 12: `MINI_GAME_ARENA`
  - Scene 13: `EVENT_FINALE`

---

## 3. Sơ đồ phụ thuộc giữa các Module (Dependency Graph)

```mermaid
flowchart TD
  Types["@vacif/types"] --> Validators["@vacif/validators"]
  Types --> Contracts["@vacif/contracts"]
  Validators --> Contracts
  Types --> SharedUtils["@vacif/shared-utils"]

  Contracts --> ServerInfra["Server Infrastructure (JSON Storage, FileLock, Journal, Logger)"]
  SharedUtils --> ServerInfra

  ServerInfra --> CoreEngines["Core Engines (StateMachine, CommandBus, RewardEngine, ScoringEngine)"]
  CoreEngines --> DomainModules["Domain Modules (Auth, Events, Participants, Challenges, Rewards, Storyline, StopChallenge, MiniGames, Media, Rankings, Reports, Backup)"]
  DomainModules --> RestSocket["REST API + Socket.IO Gateway"]

  Contracts --> WebCore["Web Core (API Client, Socket Client, Zustand Stores)"]
  WebCore --> AdminUI["Admin Dashboard (/admin)"]
  WebCore --> PresUI["Presentation Shell (/presentation/:eventCode)"]
  PresUI --> Scenes2D["Presentation Scenes (2D/CSS/Framer Motion - Phase 4 & 5)"]
  Scenes2D --> Scenes3D["3D Experience Layer (Three.js / R3F / Drei - Phase 6)"]
```

---

## 4. Business Rules đã chốt

1. **Tài khoản & Phân quyền:** Chỉ có **1 tài khoản Admin duy nhất**. Không có registration, operator role, hay tài khoản người chơi. Người chơi tương tác trực tiếp bằng chuột trên Presentation ở các giai đoạn được phép.
2. **Người chơi (Participants):**
   - Mỗi người chỉ có **1 lượt chơi chính thức**.
   - Random tại **Backend** với xác suất đồng đều trên tập người chơi đủ điều kiện (`active === true` và chưa tham gia lượt chính thức).
   - Kết quả random phải được lưu trước khi phát lên Presentation.
   - Không xóa cứng người đã tham gia nếu làm ảnh hưởng tính toàn vẹn lịch sử.
3. **Thử thách (Challenges):**
   - Người chơi chọn trực tiếp 1 thử thách trên Presentation (không được chọn nhiều lần trong 1 lượt).
   - Admin điều khiển xác nhận hoàn thành và chuyển bước tiếp theo.
4. **Phần thưởng & Tồn kho (Rewards):**
   - Người chơi chọn trực tiếp 1 phần thưởng đang `AVAILABLE` (không chia theo thứ hạng/cấp bậc).
   - Vòng đời bắt buộc: `AVAILABLE → RESERVED → REVEALED → AWARDED`.
   - Không nhầm lẫn giữa `REVEALED` (đã mở hiệu ứng trên màn hình) và `AWARDED` (Admin xác nhận đã trao quà thực tế).
   - Cơ chế lock/serialize write đảm bảo không 2 người nào nhận cùng 1 đơn vị quà cuối cùng.
5. **Stop Challenge:**
   - Người chơi thao tác `Start` và `Stop` trên Presentation; Backend ghi nhận và chốt kết quả.
   - Không cho gửi nhiều lệnh `Stop` để đổi kết quả; không cho sửa kết quả đã chốt từ giao diện người chơi hoặc trực tiếp từ frontend.
   - Thuật toán đóng gói trong module độc lập `StopChallengeEngine`.
6. **Top 3 & Bảng xếp hạng:**
   - Top 3 tính trên **toàn bộ kết quả Stop Challenge hợp lệ** trong sự kiện (không tách theo vòng/nhóm).
   - Điểm Mini-games **không được cộng** vào Top 3 Stop Challenge.
7. **Mini-games:**
   - Độc lập hoàn toàn với Stop Challenge (engine, session, kết quả, bảng xếp hạng riêng), Admin bật/tắt từng game.
8. **Storage & Media:**
   - JSON File Storage chỉ dùng 1 backend writer duy nhất (single-writer), atomic write, lock, journal, backup/restore, audit log.
   - Media lớn (ảnh, video, audio, GLB/GLTF, textures) lưu trên Object Storage / CDN; JSON chỉ lưu metadata + object key + URL.
9. **Realtime & Recovery:**
   - Không truyền Admin token sang Presentation; dùng short-lived Presentation connection token.
   - Khi Presentation mất kết nối: tự reconnect, tải snapshot mới nhất qua REST API, không phát lại command nghiệp vụ cũ.

---

## 5. Thông tin chưa đủ / Cần xác nhận (OPEN QUESTIONS & BLOCKED)

Các mục dưới đây **KHÔNG được tự ý chốt thành quy tắc production** và sẽ được đánh dấu `BLOCKED` cho đến khi Business/Stakeholder xác nhận:

| Mã | Hạng mục | Chi tiết cần xác nhận | Ảnh hưởng |
| --- | --- | --- | --- |
| **Q1** `[BLOCKED]` | **Thuật toán `StopChallengeEngine`** | Công thức tính điểm chính thức, có `targetValue` hay không, dải giá trị (min/max), tốc độ/đường cong biến thiên, thời gian timeout, điều kiện hợp lệ, và **tiêu chí xử lý đồng hạng (tie-breaker)** cho Top 3. | Phase 5 (Game Engine) & Production |
| **Q2** | **Quy tắc Skip Scene & Emergency Pause** | Những scene nào Admin được phép skip; khi Emergency Pause thì màn hình Presentation hiển thị màn hình chờ nào. | Phase 2 (State Machine) & Phase 4 |
| **Q3** | **Nhà cung cấp Object Storage / CDN** | Dùng AWS S3, Cloudflare R2, Google Cloud Storage, hay MinIO tự host? (Phase 1–3 dùng `MediaStorageAdapter` interface + local disk adapter cho dev). | Phase 3 & Phase 8 |
| **Q4** | **Danh sách Mini-games cụ thể** | Ngoài Stop Challenge, sự kiện cần những mini-game cụ thể nào (ví dụ: Quiz, Lucky Spin, Reaction...)? | Phase 5 |
| **Q5** | **Định dạng CSV Participants** | Danh sách cột chính thức khi import/export CSV (mặc định đề xuất: `employeeCode,fullName,department,avatarUrl,active`). | Phase 3 |
| **Q6** | **Ngôn ngữ & Brand Assets** | Ngôn ngữ UI trên sân khấu (Tiếng Anh Sci-Fi hay song ngữ Việt–Anh), file Logo VACIF chính thức, nhạc nền/SFX và 3D assets (GLB). | Phase 4 & Phase 6 |

---

## 6. Cấu trúc Project đã chốt (Monorepo — npm Workspaces)

```text
yep_space_2026/
├── apps/
│   ├── web/                          # React + Vite + TypeScript + Tailwind + Zustand
│   │   ├── src/
│   │   │   ├── app/                  # Router, providers, app shell
│   │   │   ├── modules/
│   │   │   │   ├── admin/            # /admin — Galactic Command Center
│   │   │   │   └── presentation/     # /presentation/:eventCode — 16:9 Stage UI
│   │   │   ├── components/           # Shared UI primitives
│   │   │   ├── scenes/               # Presentation scene components (Phase 4 & 6)
│   │   │   ├── game-components/      # Stop Challenge & Mini-game UI (Phase 5)
│   │   │   ├── hooks/
│   │   │   ├── services/             # REST & Socket clients
│   │   │   ├── stores/               # Zustand state stores
│   │   │   ├── assets/
│   │   │   └── styles/               # Futuristic Sci-Fi design tokens & CSS
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   └── package.json
│   │
│   └── server/                       # Node.js + TypeScript + Express + Socket.IO + Zod
│       ├── src/
│       │   ├── config/               # Env loader (Zod-validated) & app config
│       │   ├── shared/               # Logger (pino), AppError, asyncHandler
│       │   ├── middleware/           # Error handler, request logger, security headers
│       │   ├── infrastructure/
│       │   │   ├── file-lock/        # Serialized write queue + lockfile
│       │   │   ├── transaction-journal/ # WAL journal & crash recovery
│       │   │   ├── json-storage/     # Atomic JSON repository & schema validation
│       │   │   ├── websocket/        # Socket.IO bootstrap (mở rộng ở Phase 2)
│       │   │   ├── media-storage/    # Storage adapter interface (mở rộng ở Phase 3)
│       │   │   └── backup/           # Backup/restore service (mở rộng ở Phase 2/3)
│       │   ├── core/                 # State machine, command bus, engines (Phase 2 & 5)
│       │   ├── modules/              # Domain modules (Phase 2+)
│       │   ├── app.ts                # Express app factory
│       │   └── index.ts              # Server bootstrap & graceful shutdown
│       ├── tests/                    # Vitest unit & integration tests
│       └── package.json
│
├── packages/
│   ├── types/                        # @vacif/types
│   ├── validators/                   # @vacif/validators
│   ├── contracts/                    # @vacif/contracts
│   └── shared-utils/                 # @vacif/shared-utils
│
├── storage/                          # Runtime JSON storage (gitignored data, giữ cấu trúc)
│   ├── data/
│   ├── backups/
│   └── locks/
│
├── docs/
│   └── MASTER-PROMPT.md              # Bản gốc Master Prompt
│
├── docker/
│   ├── server.Dockerfile
│   └── web.Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
├── eslint.config.mjs
├── .prettierrc.json
├── tsconfig.base.json
├── package.json                      # Root npm workspaces
├── IMPLEMENTATION-ROADMAP.md         # File này
└── README.md
```

---

## 7. Lộ trình triển khai 8 Phases

### Phase 1 — Foundation *(Đang khởi tạo)*
- **Mục tiêu:** Dựng nền tảng monorepo sạch, type-safe, lint/format chuẩn, JSON Storage Layer an toàn (atomic write + file lock + transaction journal + test), Express server + healthcheck, React+Vite+Tailwind shell (2 route `/admin` và `/presentation/:eventCode`), Docker config.
- **Chưa làm ở Phase 1:** 3D phức tạp (Three.js/R3F), business CRUD đầy đủ, thuật toán Stop Challenge.
- **Deliverable:** `npm run build`, `npm run typecheck`, `npm run test` pass; backend `/api/v1/health` và frontend chạy được và kết nối kiểm tra trạng thái hệ thống.

### Phase 2 — Backend Core
- Admin authentication (1 tài khoản Admin, bcrypt/Argon2id, HttpOnly Secure Cookie, CSRF, rate limit).
- Core Event & Player Session State Machines + Command Bus (idempotency key).
- Domain modules & REST API: Events, Participants (uniform random + 1-turn enforcement), Challenges, Rewards (`AVAILABLE → RESERVED → REVEALED → AWARDED` + atomic stock reservation), Storyline, Audit Logs, Backup/Restore.
- Socket.IO realtime gateway + short-lived Presentation token + snapshot resync API.
- **Deliverable:** Toàn bộ API & realtime flow chạy và có integration tests.

### Phase 3 — Admin Dashboard
- Xây dựng 11 modules của Galactic Command Center tại `/admin`: Command Center, Event Config, Participants (+ CSV import/export), Challenges, Rewards & Inventory, Storyline, Stop Challenge Management, Mini-Games, Media Library (Object Storage/CDN adapter), Reports & Statistics, System Settings.
- **Deliverable:** Admin điều khiển & quản lý toàn bộ nghiệp vụ từ giao diện.

### Phase 4 — Presentation Foundation
- Full-screen 16:9 layout không menu thừa, Futuristic Sci-Fi design system (Neon Cyan / Magenta / Purple), 2D/CSS/Framer Motion transitions mượt mà trước khi gắn 3D.
- Scene Manager (13 scenes) + Socket.IO realtime sync + auto-reconnect snapshot resync.
- Luồng tương tác sân khấu: Intro → Hero Summoning → Hero Arrival → Mission Selection → Mission Execution → Loot Selection → Reward Reveal → Hero Result → Ranking → Finale.
- **Deliverable:** Presentation chạy đồng bộ realtime end-to-end với Admin.

### Phase 5 — Game Engine
- Triển khai `StopChallengeEngine` (theo công thức chính thức sau khi chốt **Q1**; nếu chưa chốt chỉ giữ interface + test harness + đánh dấu `BLOCKED`).
- Mini-game framework độc lập + session/result/ranking riêng.
- Global Top 3 Ranking engine + anti-duplicate Stop command protection.
- **Deliverable:** Stop Challenge & Mini-games hoạt động chuẩn xác, có unit & concurrency tests.

### Phase 6 — 3D Experience & Audio
- Tích hợp Three.js / React Three Fiber / Drei.
- Môi trường vũ trụ 3D, Galactic Portal, hiệu ứng Hero Summoning, Holographic Mission Cards, 3D Reward Reveal, Energy Reactor Core.
- Hệ thống âm thanh (BGM + SFX) và WebGL fallback cho thiết bị yếu.
- **Deliverable:** Trải nghiệm sân khấu 3D điện ảnh, ổn định FPS.

### Phase 7 — Testing & Hardening
- Kiểm thử end-to-end 16 kịch bản bắt buộc (Auth, uniform random, 1-turn, stock race condition, duplicate reward/stop, pause/resume, reconnect, backend restart, JSON journal recovery, asset failure, WebGL fallback, 16:9 full-screen).
- Cập nhật đồng bộ toàn bộ 14 tài liệu trong `docs/`.

### Phase 8 — Deployment
- Production build, Docker Compose + HTTPS reverse proxy, Persistent volume cho `storage/`, Object Storage/CDN, backup automation & restore drill, production smoke test.
