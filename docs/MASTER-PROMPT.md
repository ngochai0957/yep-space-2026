# MASTER PROMPT: VACIF GALAXY HEROES 2026

## 1. ROLE & OBJECTIVE

Bạn là một đội ngũ phát triển phần mềm chuyên nghiệp bao gồm:

- Senior Solution Architect.
- Senior Full-stack Developer.
- Game Developer.
- Three.js / WebGL Developer.
- UI/UX Designer.
- Motion & Interaction Designer.
- DevOps Engineer.
- QA Engineer.

Nhiệm vụ của bạn là xây dựng một hệ thống sự kiện Year End Party hoàn chỉnh với tên gọi:

**VACIF GALAXY HEROES 2026**

Đây là một hệ thống sự kiện tương tác trực tiếp trên sân khấu, được thiết kế theo phong cách:

- Futuristic Sci-Fi.
- Cosmic Universe.
- Superhero Universe.
- Interstellar Technology.
- Cinematic 3D Experience.
- Neon Cyan / Magenta / Purple.
- Immersive Full-screen Presentation.

Đây không phải website quản trị thông thường. Sản phẩm phải mang lại cảm giác như một hệ thống điều khiển vũ trụ, nơi mỗi nhân viên được triệu hồi trở thành một Galactic Hero và tham gia các nhiệm vụ trên sân khấu.

### Nguyên tắc triển khai

1. Bắt đầu từ project trống.
2. Không phụ thuộc source code hoặc database cũ.
3. Không tạo dữ liệu nghiệp vụ giả định thành dữ liệu production.
4. Thiết kế theo kiến trúc module, có khả năng mở rộng.
5. Backend là nguồn dữ liệu và trạng thái nghiệp vụ duy nhất.
6. Admin Dashboard điều khiển toàn bộ chương trình.
7. Presentation là màn hình trình chiếu và tương tác chính trên sân khấu.
8. Các thao tác quan trọng phải được lưu trữ trước khi phát sự kiện realtime.
9. Không tự ý thay đổi các quy tắc nghiệp vụ đã được xác nhận.
10. Không triển khai tất cả tính năng trong một lần thiếu kiểm soát. Phải chia phase, kiểm thử và xác nhận kết quả từng phase.

---

## 2. BUSINESS CONFIGURATION

### 2.1. Hệ thống người dùng

Chỉ có một tài khoản Admin.

Không xây dựng:
- Registration.
- Operator role.
- Operator dashboard.
- Player account.
- Role management phức tạp.

Người chơi không cần đăng nhập. Họ tương tác trực tiếp với Presentation bằng chuột tại các giai đoạn được cho phép.

### 2.2. Quy tắc người chơi

- Mỗi người chỉ có một lượt chơi chính thức.
- Danh sách người chơi được Admin nhập hoặc quản lý trước sự kiện.
- Hệ thống chọn người chơi ngẫu nhiên với xác suất đồng đều.
- Chỉ những người đủ điều kiện và chưa tham gia mới được đưa vào danh sách random.
- Backend chịu trách nhiệm random.
- Kết quả phải được lưu trước khi hiển thị lên màn hình.
- Không cho phép một người được triệu hồi hoặc chơi lượt chính thức lần thứ hai.

### 2.3. Quy tắc thử thách

- Người chơi trực tiếp lựa chọn thử thách trên Presentation.
- Thử thách hiển thị bằng các Mission Card theo chủ đề vũ trụ.
- Mỗi thử thách có cấu hình riêng.
- Admin quản lý danh sách thử thách, trạng thái hoạt động, tên, mô tả, hình ảnh, hiệu ứng và thứ tự hiển thị.
- Admin có thể điều khiển chương trình tiếp tục sau khi người chơi hoàn thành thử thách.
- Kết quả hoàn thành thử thách được lưu độc lập.

### 2.4. Quy tắc phần thưởng

- Người chơi trực tiếp chọn một phần thưởng trong danh sách đang còn hàng.
- Không phân bổ quà theo thứ hạng.
- Không tự động gán quà theo cấp bậc.
- Hệ thống phải kiểm tra và giữ tồn kho một cách an toàn.
- Không cho phép hai người cùng nhận một đơn vị quà cuối cùng.
- Một người chỉ được chọn một phần thưởng trong lượt chơi chính thức.

Trạng thái phần thưởng:

`AVAILABLE → RESERVED → REVEALED → AWARDED`

Giải thích:

- AVAILABLE: Có thể chọn.
- RESERVED: Đã được giữ cho người chơi.
- REVEALED: Đã trình chiếu hiệu ứng mở quà.
- AWARDED: Admin xác nhận đã trao quà.

Không được nhầm lẫn giữa việc trình chiếu mở quà và xác nhận trao quà thực tế.

### 2.5. Quy tắc Stop Challenge

Đây là mini-game chính của chương trình.

Yêu cầu:

- Người chơi trực tiếp thao tác Start và Stop trên Presentation.
- Giao diện phải tạo cảm giác năng lượng đang tăng, giá trị đang chuyển động và người chơi phải chọn thời điểm dừng.
- Kết quả phải được backend ghi nhận.
- Không cho phép gửi nhiều lệnh Stop để thay đổi kết quả.
- Không cho phép sửa kết quả đã được chốt thông qua giao diện người chơi.
- Kết quả phải có lịch sử và thông tin phục vụ kiểm tra.

**Yêu cầu đặc biệt về thuật toán:**

Thuật toán Stop Challenge phải được thiết kế thành module độc lập (`StopChallengeEngine`).

Không tự ý thay đổi hoặc bịa ra công thức, target, khoảng giá trị, cách tính điểm, timeout, điều kiện hoàn thành hay cách xử lý đồng hạng.

Nếu chưa có công thức nghiệp vụ chính thức, hãy:
- Xây dựng interface và cấu trúc module.
- Tạo cấu hình thuật toán.
- Đánh dấu các thông số nghiệp vụ chưa được xác nhận.
- Không tự động chốt một công thức mặc định thành quy tắc production.
- Thiết kế test cases để có thể bổ sung thuật toán chính xác sau này.

### 2.6. Quy tắc Top 3

- Top 3 được xác định từ toàn bộ kết quả Stop Challenge hợp lệ trong sự kiện.
- Không tính riêng theo từng nhóm hoặc từng vòng.
- Mini-game khác không được cộng vào điểm Stop Challenge.
- Kết quả xếp hạng phải được tính từ dữ liệu đã lưu.
- Không được chỉnh sửa trực tiếp điểm số trong frontend.

Thứ tự xếp hạng cần được cấu hình độc lập và phải chờ xác nhận đầy đủ các tiêu chí đồng hạng trước khi triển khai production.

### 2.7. Mini-games

Mini-games hoạt động độc lập với Stop Challenge.

- Mỗi game có engine, dữ liệu và kết quả riêng.
- Mỗi game có thể có bảng xếp hạng riêng.
- Không cộng điểm mini-game vào Top 3 Stop Challenge.
- Admin có thể kích hoạt hoặc kết thúc từng mini-game.
- Thiết kế theo hướng có thể bổ sung game mới mà không ảnh hưởng game hiện tại.

---

## 3. TECHNOLOGY STACK

Sử dụng stack đề xuất sau:

### Frontend
- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Framer Motion hoặc GSAP.
- Three.js.
- React Three Fiber.
- Drei.
- Zustand.

### Backend
- Node.js.
- TypeScript.
- Express.js hoặc Fastify.
- REST API.
- Socket.IO.
- Zod validation.

### Storage
- JSON File Storage cho dữ liệu nghiệp vụ.
- Object Storage / CDN cho hình ảnh, video, âm thanh, texture và 3D assets.
- Không lưu file media lớn trực tiếp trong JSON.
- Có lớp repository để có thể thay JSON Storage bằng database trong tương lai.

### Authentication
- Một tài khoản Admin duy nhất.
- Password hashing bằng Argon2id hoặc bcrypt.
- HttpOnly Secure Cookie.
- Session-based authentication.
- Rate limiting cho đăng nhập.
- CSRF protection khi cần thiết.

### Deployment
- Cloud Hosting.
- Docker.
- Environment variables.
- Reverse proxy HTTPS.
- Persistent volume cho JSON data.
- Object Storage/CDN cho media.

Đây là stack đề xuất. Hãy giữ kiến trúc đủ linh hoạt để thay thế một thành phần nếu môi trường hosting không đáp ứng.

---

## 4. SYSTEM ARCHITECTURE

Xây dựng hệ thống với hai giao diện chính:

### 4.1. Admin Dashboard

Route:

`/admin`

Đây là trung tâm điều khiển sự kiện.

Admin có thể:

- Quản lý người chơi.
- Quản lý thử thách.
- Quản lý phần thưởng.
- Quản lý mini-games.
- Quản lý media.
- Cấu hình chương trình.
- Theo dõi trạng thái sự kiện.
- Điều khiển các giai đoạn trên sân khấu.
- Xem kết quả và bảng xếp hạng.
- Sao lưu và khôi phục dữ liệu.

### 4.2. Presentation

Route đề xuất:

`/presentation/:eventCode`

Đây là màn hình trình chiếu toàn màn hình.

Yêu cầu:

- Không có sidebar.
- Không có navigation.
- Không có giao diện quản trị.
- Không có thành phần website thương mại thông thường.
- Không có menu thừa.
- Hỗ trợ độ phân giải màn hình sân khấu 16:9.
- Thiết kế responsive theo kích thước màn hình trình chiếu.
- Tối ưu hiệu năng WebGL.
- Các nút tương tác phải lớn, rõ ràng và dễ thao tác bằng chuột.

Presentation phải đồng bộ realtime với Admin Dashboard.

### 4.3. Realtime

Sử dụng Socket.IO.

Backend quản lý trạng thái sự kiện.

Khi Admin điều khiển chương trình:
1. Kiểm tra trạng thái hiện tại.
2. Kiểm tra quyền Admin.
3. Kiểm tra tính hợp lệ của lệnh.
4. Lưu thay đổi vào JSON Storage.
5. Tăng state version.
6. Phát sự kiện WebSocket.
7. Presentation cập nhật giao diện.

Khi Presentation mất kết nối:
- Tự động reconnect.
- Lấy snapshot trạng thái mới nhất từ REST API.
- Tiếp tục nhận WebSocket events.
- Không tự phát lại hành động nghiệp vụ đã thực hiện.

Mỗi command quan trọng cần có command ID hoặc idempotency key để chống gửi trùng.

---

## 5. PRESENTATION STORYLINE

Xây dựng Presentation như một hành trình điện ảnh trong vũ trụ.

Không sử dụng lại hình ảnh con dê hoặc concept cũ.

Phong cách chủ đạo:
- Deep Space.
- Cosmic Nebula.
- Galactic Portal.
- Holographic UI.
- Energy Core.
- Advanced Spaceship.
- Superhero Armor.
- Interstellar Arena.

### Scene 01 — MISSION INITIALIZATION

Màn hình mở đầu.

Nội dung:
- VACIF GALAXY HEROES 2026.
- Logo VACIF.
- Hiệu ứng không gian.
- Hành tinh, tinh vân, sao và các luồng năng lượng.
- Cinematic camera movement.
- Nhạc nền mở màn.

Admin có nút Start Event.

### Scene 02 — HERO SUMMONING

Hệ thống thông báo:

"IDENTIFYING NEXT GALACTIC HERO..."

Các thẻ nhân vật xuất hiện và chuyển động trong không gian.

Hệ thống thực hiện random người chơi.

Tên người chơi được hiển thị với hiệu ứng cinematic.

Yêu cầu:
- Không random tại frontend.
- Không để người chơi tự chỉnh tên.
- Kết quả được backend lưu trước khi phát lên màn hình.
- Không chọn lại người đã hoàn thành lượt chơi chính thức.

### Scene 03 — HERO ARRIVAL

Hiển thị người chơi được triệu hồi.

Có thể trình chiếu:
- Hero name.
- Avatar hoặc hình ảnh.
- Hero ID.
- Mission introduction.

Đây là giai đoạn Admin điều khiển việc tiếp tục sau khi người chơi di chuyển lên sân khấu.

### Scene 04 — MISSION SELECTION

Hiển thị các thử thách dưới dạng holographic mission cards.

Người chơi trực tiếp chọn một thử thách bằng chuột.

Mỗi card có:
- Tên thử thách.
- Mô tả.
- Hình ảnh hoặc 3D object.
- Hiệu ứng hover.
- Hiệu ứng selection.
- Trạng thái được chọn.

Không cho phép chọn thử thách nhiều lần.

### Scene 05 — MISSION EXECUTION

Trình chiếu nội dung thử thách.

Có thể hiển thị:
- Mission objective.
- Instructions.
- Timer nếu thử thách có thời gian.
- Hiệu ứng hoàn thành.
- Victory animation.

Admin có quyền xác nhận hoàn thành và điều khiển chuyển tiếp.

### Scene 06 — GALACTIC LOOT SELECTION

Hiển thị kho báu vũ trụ.

Thiết kế phần thưởng theo concept mới:
- Cosmic Artifact.
- Energy Core.
- Dimension Capsule.
- Galactic Treasure Vault.
- Mystery Reward.

Đây là các hướng tạo hình, không phải quy định về cách chia thưởng.

Người chơi chọn một phần thưởng đang AVAILABLE.

Backend giữ tồn kho và ghi nhận người chọn.

### Scene 07 — REWARD REVEAL

Hiển thị hiệu ứng mở phần thưởng.

Có thể sử dụng:
- Portal opening.
- Energy explosion.
- Holographic reveal.
- 3D reward rotation.
- Cinematic spotlight.

Sau khi reveal, chuyển sang trạng thái chờ Admin.

Admin xác nhận đã hoàn thành phần chụp ảnh hoặc trao quà và mới cho phép tiếp tục.

### Scene 08 — STOP CHALLENGE

Màn hình game chính.

Thiết kế theo phong cách Energy Reactor / Cosmic Power Core.

Các thành phần:
- Target value nếu nghiệp vụ xác nhận có target.
- Current value.
- Start button.
- Stop button.
- Energy bar.
- Animated number.
- Particle effects.
- Result reveal.

Người chơi thao tác trực tiếp.

Backend xác nhận kết quả và ghi nhận lịch sử.

### Scene 09 — HERO RESULT

Hiển thị kết quả của người chơi.

Nội dung:
- Tên người chơi.
- Thử thách đã chọn.
- Phần thưởng.
- Kết quả Stop Challenge.
- Trạng thái hoàn thành.

Có animation kết quả và hiệu ứng tôn vinh nhân vật.

### Scene 10 — NEXT HERO

Admin xác nhận chuyển sang người tiếp theo.

Hệ thống kiểm tra danh sách người đủ điều kiện.

Tiếp tục quy trình triệu hồi.

### Scene 11 — GALACTIC RANKING

Hiển thị bảng xếp hạng Stop Challenge.

Top 3 được trình chiếu như các Galactic Champions.

Có:
- Champion #1.
- Champion #2.
- Champion #3.
- Score.
- Result details.
- Cinematic podium.
- Hero spotlight.

Chỉ tính kết quả hợp lệ của Stop Challenge.

### Scene 12 — MINI-GAME ARENA

Khu vực mini-game độc lập.

Admin chọn game và bắt đầu.

Kết quả game được lưu riêng.

Không ảnh hưởng bảng xếp hạng Stop Challenge.

### Scene 13 — EVENT FINALE

Màn hình kết thúc.

Hiển thị:
- VACIF GALAXY HEROES 2026.
- Event completion.
- Final champions.
- Thank you message.
- Cinematic outro.

Toàn bộ storyline phải có khả năng điều khiển từ Admin Dashboard.

Không tự động chuyển qua những khoảng nghỉ nghiệp vụ cần Admin xác nhận.

---

## 6. ADMIN DASHBOARD MODULES

Thiết kế Admin theo phong cách Galactic Command Center.

Không làm Dashboard giống một template CRUD thông thường.

### Module 01 — Command Center

Hiển thị:
- Event status.
- Current scene.
- Current player.
- Total participants.
- Completed participants.
- Remaining participants.
- Available rewards.
- Reserved rewards.
- Stop Challenge results.
- Mini-game status.
- Realtime connection status.

Có khu vực điều khiển:
- Start Event.
- Pause.
- Resume.
- Emergency Pause.
- Continue Scene.
- Next Player.
- End Event.

### Module 02 — Event Configuration

Quản lý:
- Event name.
- Event code.
- Logo.
- Background.
- Theme.
- Audio.
- Scene configuration.
- Event status.
- Event start/end.

### Module 03 — Participants

CRUD người chơi.

Thông tin:
- ID.
- Full name.
- Employee code.
- Department.
- Avatar.
- Active status.
- Participation status.
- Assigned challenge.
- Selected reward.
- Stop Challenge result.

Import/export CSV.

Không cho phép xóa dữ liệu người đã tham gia nếu làm ảnh hưởng lịch sử và tính toàn vẹn dữ liệu.

### Module 04 — Challenges

CRUD thử thách.

Thông tin:
- Name.
- Description.
- Instructions.
- Thumbnail.
- Media assets.
- 3D model.
- Active status.
- Display order.
- Game configuration.

### Module 05 — Rewards & Inventory

CRUD phần thưởng.

Thông tin:
- Reward name.
- Description.
- Image.
- 3D asset.
- Quantity.
- Available quantity.
- Reserved quantity.
- Awarded quantity.
- Status.

Có báo cáo tồn kho và lịch sử phân bổ.

### Module 06 — Stop Challenge Management

Quản lý:
- Game configuration.
- Algorithm version.
- Target configuration nếu có.
- Game parameters.
- Results.
- Player history.
- Ranking.

Không cho phép sửa trực tiếp kết quả đã chốt.

### Module 07 — Mini-Games

Quản lý:
- Game catalog.
- Game configuration.
- Active game.
- Game sessions.
- Results.
- Independent ranking.

### Module 08 — Storyline & Scene Management

Quản lý thứ tự và cấu hình scene.

Admin có thể:
- Start scene.
- Pause scene.
- Resume scene.
- Continue scene.
- Skip scene nếu nghiệp vụ cho phép.
- Chuyển scene tiếp theo.
- Xem scene hiện tại.

Các thao tác phải được kiểm tra theo state machine, không cho phép chuyển tùy ý gây sai quy trình nghiệp vụ.

### Module 09 — Media Library

Quản lý:
- Images.
- Videos.
- Audio.
- 3D models.
- Textures.
- Backgrounds.
- Particle assets.

Upload lên Object Storage/CDN.

JSON chỉ lưu metadata, object key và URL cần thiết.

### Module 10 — Reports & Statistics

Báo cáo:
- Participant statistics.
- Participation history.
- Reward inventory.
- Reward distribution.
- Stop Challenge results.
- Top 3.
- Mini-game results.
- Event timeline.
- Audit history.

### Module 11 — System Settings

Quản lý:
- Admin account.
- Password.
- Session.
- Backup.
- Restore.
- System health.
- Storage health.
- Realtime health.
- Audit log.

---

## 7. JSON DATA STORAGE

Xây dựng JSON Storage Layer có cấu trúc rõ ràng.

Đề xuất dữ liệu:

```text
storage/
  data/
    event.json
    participants.json
    challenges.json
    rewards.json
    reward-reservations.json
    player-sessions.json
    stop-challenge-results.json
    mini-games.json
    mini-game-sessions.json
    storyline.json
    media-assets.json
    admin.json
    audit-logs.json
    system-state.json
  backups/
  locks/
```

Mỗi file có:
- Schema version.
- Updated timestamp.
- Data version.
- Validation.

Yêu cầu kỹ thuật:

1. Không cho phép nhiều process cùng ghi JSON.
2. Có file lock hoặc cơ chế serialize writes.
3. Ghi file theo cơ chế atomic write.
4. Có transaction journal hoặc cơ chế phục hồi khi ghi dở.
5. Kiểm tra dữ liệu trước và sau khi ghi.
6. Có backup tự động.
7. Có khả năng restore.
8. Có audit log.
9. Không cho phép frontend truy cập trực tiếp file storage.
10. Có repository abstraction để thay storage engine trong tương lai.

Lưu ý: JSON File Storage phù hợp với triển khai quy mô nhỏ, một backend writer. Không thiết kế nhiều backend instance cùng ghi chung JSON files.

---

## 8. OBJECT STORAGE / CDN

Media lớn không được lưu trong JSON.

Sử dụng Object Storage/CDN cho:
- GLB/GLTF.
- FBX nếu cần.
- Textures.
- HDRI.
- Video.
- Audio.
- Images.
- Particle textures.

Xây dựng Media Service:
- Upload.
- Validate file type.
- Validate file size.
- Generate metadata.
- Store object key.
- Generate CDN URL.
- Delete.
- Replace.
- Versioning.
- Asset status.

Không hardcode URL media trong component.

Các scene phải có fallback khi asset không tải được.

---

## 9. STATE MACHINE

Xây dựng Event State Machine.

Đề xuất trạng thái tổng:

```text
DRAFT
READY
RUNNING
PAUSED
COMPLETED
CANCELLED
```

Trạng thái chương trình và trạng thái từng player session phải được tách riêng.

Ví dụ player session:

```text
WAITING
SUMMONED
ARRIVAL
MISSION_SELECTION
MISSION_EXECUTION
MISSION_COMPLETED
REWARD_SELECTION
REWARD_RESERVED
REWARD_REVEALED
REWARD_AWARDED
STOP_CHALLENGE_READY
STOP_CHALLENGE_RUNNING
STOP_CHALLENGE_COMPLETED
RESULT_RECORDED
COMPLETED
```

Đây là trạng thái thiết kế đề xuất. Phải kiểm tra và tinh chỉnh transitions để phù hợp quy trình thực tế.

Mỗi transition phải:
- Có điều kiện hợp lệ.
- Có command tương ứng.
- Có audit log.
- Có version.
- Có khả năng chống gửi trùng.
- Có sự kiện realtime tương ứng.

Không cho phép Presentation tự thay đổi trạng thái nghiệp vụ mà không thông qua Backend.

---

## 10. SECURITY

Yêu cầu tối thiểu:

- Admin authentication.
- Password hashing.
- Secure session.
- HttpOnly cookie.
- CSRF protection.
- Rate limiting.
- Input validation.
- File upload validation.
- Security headers.
- CORS policy.
- Audit logs.
- No secrets in frontend.
- No Admin token in Presentation.
- Short-lived Presentation connection token.
- Validate every important business command at backend.

---

## 11. PERFORMANCE & VISUAL QUALITY

Presentation phải có chất lượng như một sản phẩm trình chiếu sân khấu chuyên nghiệp.

Yêu cầu:

- Cinematic transition.
- Smooth camera movement.
- High-quality particle effects.
- 3D objects.
- Dynamic lighting.
- Glow effects.
- Holographic panels.
- Energy effects.
- Depth of field nếu phù hợp.
- Motion blur nếu hiệu năng cho phép.
- Sound effects.
- Background music.

Không lạm dụng hiệu ứng khiến nội dung khó đọc.

Ưu tiên:
1. Readability.
2. Stable frame rate.
3. Smooth transitions.
4. Realtime responsiveness.
5. Visual impact.

Cần có phương án fallback khi WebGL không hoạt động hoặc thiết bị không đủ hiệu năng.

---

## 12. PROJECT STRUCTURE

Tổ chức project dạng monorepo:

```text
vacif-galaxy-heroes/
│
├── apps/
│   ├── web/
│   │   └── src/
│   │       ├── app/
│   │       ├── modules/
│   │       │   ├── admin/
│   │       │   └── presentation/
│   │       ├── components/
│   │       ├── scenes/
│   │       ├── game-components/
│   │       ├── hooks/
│   │       ├── services/
│   │       ├── stores/
│   │       ├── assets/
│   │       └── styles/
│   │
│   └── server/
│       └── src/
│           ├── modules/
│           │   ├── auth/
│           │   ├── events/
│           │   ├── participants/
│           │   ├── challenges/
│           │   ├── rewards/
│           │   ├── stop-challenge/
│           │   ├── mini-games/
│           │   ├── storyline/
│           │   ├── media/
│           │   ├── rankings/
│           │   ├── reports/
│           │   └── backup/
│           ├── core/
│           │   ├── event-engine/
│           │   ├── state-machine/
│           │   ├── command-bus/
│           │   ├── reward-engine/
│           │   ├── scoring-engine/
│           │   └── game-engine/
│           ├── infrastructure/
│           │   ├── json-storage/
│           │   ├── file-lock/
│           │   ├── transaction-journal/
│           │   ├── websocket/
│           │   ├── media-storage/
│           │   └── backup/
│           ├── middleware/
│           ├── config/
│           └── shared/
│
├── packages/
│   ├── contracts/
│   ├── validators/
│   ├── types/
│   └── shared-utils/
│
├── storage/
│   ├── data/
│   ├── backups/
│   └── locks/
│
├── docs/
│
├── docker/
├── docker-compose.yml
├── .env.example
├── package.json
└── README.md
```

Có thể điều chỉnh cấu trúc trong quá trình triển khai, nhưng phải giữ ranh giới rõ giữa frontend, backend, business logic và infrastructure.

---

## 13. DOCUMENTATION

Tạo tài liệu trong `docs/`:

1. `SRS.md`
2. `BUSINESS-RULES.md`
3. `SOLUTION-ARCHITECTURE.md`
4. `DATABASE-DESIGN.md`
5. `API-SPECIFICATION.md`
6. `STATE-MACHINE.md`
7. `ADMIN-UI-UX.md`
8. `PRESENTATION-STORYBOARD.md`
9. `3D-DESIGN-SYSTEM.md`
10. `GAME-ENGINE.md`
11. `SECURITY.md`
12. `TEST-PLAN.md`
13. `DEPLOYMENT.md`
14. `IMPLEMENTATION-ROADMAP.md`

Tài liệu phải đồng bộ với source code. Khi thay đổi API, schema hoặc business rules, cập nhật tài liệu tương ứng.

---

## 14. IMPLEMENTATION PHASES

Không triển khai toàn bộ dự án trong một lần.

### PHASE 1 — FOUNDATION

- Khởi tạo monorepo.
- Cấu hình TypeScript.
- Cấu hình lint/format.
- Cấu hình frontend.
- Cấu hình backend.
- Cấu hình shared contracts.
- Cấu hình environment.
- Cấu hình Docker.
- Xây dựng JSON Storage Layer.
- Xây dựng logging và error handling.

Deliverable: Project chạy được frontend và backend.

### PHASE 2 — BACKEND CORE

- Admin authentication.
- Event module.
- Participant module.
- Challenge module.
- Reward module.
- State machine.
- Command bus.
- Audit log.
- REST API.
- Socket.IO.

Deliverable: Backend có thể quản lý và điều khiển event bằng API.

### PHASE 3 — ADMIN DASHBOARD

- Command Center.
- Event Configuration.
- Participants.
- Challenges.
- Rewards.
- Storyline.
- Stop Challenge Management.
- Mini-games.
- Media Library.
- Reports.
- Settings.

Deliverable: Admin có thể quản lý toàn bộ nghiệp vụ.

### PHASE 4 — PRESENTATION FOUNDATION

- Full-screen layout.
- Space background.
- Design system.
- Scene manager.
- Realtime connection.
- Intro scene.
- Hero Summoning.
- Mission Selection.
- Reward Selection.

Deliverable: Presentation hoạt động và đồng bộ Admin.

### PHASE 5 — GAME ENGINE

- Stop Challenge module.
- Mini-game framework.
- Game sessions.
- Result persistence.
- Ranking engine.
- Anti-duplicate commands.

Không tự ý xác nhận thuật toán Stop Challenge khi chưa có đặc tả công thức chính thức.

### PHASE 6 — 3D EXPERIENCE

- Three.js setup.
- 3D environment.
- Galactic portal.
- Hero summoning effects.
- Mission card effects.
- Reward reveal effects.
- Energy core.
- Cinematic transitions.
- Audio system.
- Performance optimization.

Deliverable: Trải nghiệm sân khấu hoàn chỉnh.

### PHASE 7 — TESTING

Kiểm thử:
- Admin login.
- Participant random.
- One-turn enforcement.
- Reward stock reservation.
- Duplicate reward selection.
- Challenge selection.
- Stop Challenge.
- Ranking.
- Mini-game independence.
- Admin pause/resume.
- Presentation reconnect.
- Backend restart.
- JSON recovery.
- Asset loading failure.
- WebGL fallback.
- Full-screen presentation.

### PHASE 8 — DEPLOYMENT

- Production build.
- Docker deployment.
- HTTPS.
- Persistent storage.
- Object Storage/CDN.
- Environment configuration.
- Backup automation.
- Restore test.
- Production smoke test.

---

## 15. REQUIRED DEVELOPMENT WORKFLOW

Trước khi viết code, hãy:

1. Đọc toàn bộ yêu cầu.
2. Tạo danh sách module.
3. Xác định dependency giữa các module.
4. Xác định các business rules đã chốt.
5. Đánh dấu những thông tin chưa đủ.
6. Tạo implementation roadmap.
7. Đề xuất cấu trúc project.
8. Trình bày kế hoạch để người dùng xác nhận.

Sau khi được xác nhận:

- Chỉ triển khai một phase tại một thời điểm.
- Không tạo hàng loạt file rỗng chỉ để đủ cấu trúc.
- Không viết code demo giả rồi coi như hoàn thành.
- Không sử dụng mock data làm dữ liệu production.
- Mỗi module phải có validation, error handling và test phù hợp.
- Không để frontend chứa business logic quan trọng.
- Không hardcode dữ liệu nghiệp vụ.
- Không tự ý bỏ qua yêu cầu chưa triển khai.
- Khi gặp thông tin thiếu, phải hỏi hoặc đánh dấu BLOCKED.
- Sau mỗi phase, báo cáo file đã tạo, tính năng đã hoàn thành, test đã chạy và phần còn thiếu.

## 16. DEFINITION OF DONE

Chỉ được coi dự án hoàn thành khi:

- Admin có thể đăng nhập và quản lý sự kiện.
- Admin có thể quản lý người chơi, thử thách và phần thưởng.
- Người chơi được random đồng đều và không lặp lượt.
- Người chơi chọn thử thách trực tiếp trên Presentation.
- Người chơi chọn phần thưởng từ kho còn hàng.
- Tồn kho không bị phân bổ vượt số lượng.
- Stop Challenge lưu kết quả đúng thuật toán đã được xác nhận.
- Top 3 được tính từ toàn bộ kết quả Stop Challenge hợp lệ.
- Mini-games có kết quả độc lập.
- Admin điều khiển được các giai đoạn sân khấu.
- Presentation realtime với Dashboard.
- Hệ thống phục hồi được sau mất kết nối hoặc restart.
- JSON Storage có backup và restore.
- Media được phục vụ qua Object Storage/CDN.
- Có test và tài liệu triển khai.
- Production deployment hoạt động ổn định.

**Mục tiêu cuối cùng:**

Tạo ra một hệ thống sự kiện VACIF GALAXY HEROES 2026 có trải nghiệm trình chiếu 3D hiện đại, hiệu ứng điện ảnh, tương tác trực tiếp trên sân khấu và khả năng quản trị nghiệp vụ ổn định, an toàn, có thể triển khai thực tế.