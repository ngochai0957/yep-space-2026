# UI/UX MASTER PROMPT
# VACIF GALAXY HEROES 2026
## GALACTIC COMMAND CENTER & CINEMATIC STAGE EXPERIENCE

---

# 1. DESIGNER ROLE

Bạn là một Creative Director, Senior Product Designer, UI/UX Architect, Motion Designer và 3D Experience Designer.

Nhiệm vụ là thiết kế và triển khai toàn bộ trải nghiệm giao diện cho VACIF GALAXY HEROES 2026.

Sản phẩm có hai giao diện:

1. **GALACTIC COMMAND CENTER:** Admin Dashboard.
2. **GALACTIC STAGE:** Màn hình Presentation tương tác trên sân khấu.

Hai giao diện phải thuộc cùng một vũ trụ thiết kế, nhưng phục vụ hai mục tiêu hoàn toàn khác nhau.

Admin Dashboard ưu tiên khả năng điều khiển, độ chính xác và khả năng quan sát.

Presentation ưu tiên cảm xúc, hiệu ứng điện ảnh, tương tác trực quan và khả năng thu hút khán giả.

Không sử dụng một layout chung cho cả hai.

# 2. CREATIVE DIRECTION

## 2.1. Concept

Tên concept:

**VACIF GALAXY HEROES — AWAKEN THE UNIVERSE**

Thông điệp:

"Every Hero Has a Mission. Every Mission Creates a Legend."

Hình dung thế giới:

- VACIF là một Galactic Organization.
- Sự kiện diễn ra trong một Galactic Universe.
- Người chơi là những Galactic Heroes.
- Thử thách là Galactic Missions.
- Phần thưởng là Cosmic Artifacts.
- Stop Challenge là Energy Reactor.
- Top 3 là Galactic Champions.
- Admin là Galactic Commander.

Đây là concept tạo hình và ngôn ngữ trải nghiệm, không thay đổi các quy tắc nghiệp vụ.

## 2.2. Visual Direction

Sử dụng ngôn ngữ thiết kế:

- Premium Sci-Fi.
- Cinematic Space.
- Futuristic Interface.
- Advanced Hologram.
- Superhero Universe.
- Immersive 3D Environment.
- Neon Energy.
- Dark Luxury Technology.

Tránh:
- Giao diện game trẻ em.
- Cartoon.
- Quá nhiều màu neon cùng lúc.
- Quá nhiều đường viền phát sáng.
- Card bo góc quá mức.
- Dashboard template phổ thông.
- Hiệu ứng gây rối mắt.
- Text quá nhỏ trên màn hình sân khấu.
- Các hiệu ứng không phục vụ nội dung.

# 3. DESIGN SYSTEM

## 3.1. Color Palette

<palette>
</palette>

Sử dụng bảng màu đề xuất:

| Token | Hex | Vai trò |
|---|---|---|
| Void Black | #050711 | Nền chính |
| Deep Space | #0A1020 | Nền phụ |
| Cosmic Navy | #101A35 | Surface |
| Hologram Cyan | #00E5FF | Primary accent |
| Electric Blue | #397BFF | Secondary accent |
| Plasma Magenta | #D946EF | Accent phụ |
| Nebula Purple | #8B5CF6 | Cosmic highlight |
| Stellar White | #F5F8FF | Text chính |
| Muted Silver | #94A3B8 | Text phụ |
| Success Green | #22C55E | Success |
| Warning Amber | #F59E0B | Warning |
| Danger Red | #EF4444 | Error |

Quy tắc:

- 70% Dark Space.
- 20% Neutral Surface.
- 10% Accent Color.

Cyan là màu nhận diện chính.

Magenta và Purple dùng để tạo chiều sâu.

Không sử dụng tất cả accent cùng cường độ trên một màn hình.

## 3.2. Typography

Đề xuất:

- Heading: Orbitron.
- Body: Inter.
- Technical labels: JetBrains Mono.

Typography phải có hierarchy rõ ràng.

Presentation sử dụng tiêu đề lớn, dễ đọc từ xa.

Admin sử dụng typography rõ ràng, dễ đọc trong thời gian vận hành dài.

## 3.3. Shape Language

Sử dụng:
- Angular panels.
- Thin technical borders.
- Layered glass surfaces.
- Geometric frames.
- Holographic separators.
- Subtle corner cuts.
- Circular energy indicators.

Không lạm dụng border-radius dạng pill.

## 3.4. Lighting

Các hiệu ứng ánh sáng:
- Cyan glow.
- Purple ambient light.
- Magenta rim light.
- Soft bloom.
- Volumetric lighting nếu hiệu năng cho phép.

Glow chỉ nhấn mạnh thành phần quan trọng.

Không tạo glow trên mọi component.

## 3.5. Background System

Xây dựng các background layer:

1. Base dark gradient.
2. Starfield.
3. Nebula clouds.
4. Distant planets.
5. Grid or orbital lines.
6. Floating particles.
7. Light beams.

Các layer cần có khả năng bật/tắt theo scene.

Không bắt buộc mọi scene sử dụng toàn bộ background layers.

# 4. ADMIN DASHBOARD — GALACTIC COMMAND CENTER

## 4.1. General Layout

Admin Dashboard là trung tâm điều hành vũ trụ.

Bố cục đề xuất:

```text
┌──────────────────────────────────────────────────────────────┐
│ VACIF GALAXY COMMAND                  EVENT STATUS   ADMIN   │
├───────────────┬──────────────────────────────────────────────┤
│               │                                              │
│ COMMAND       │             MAIN WORKSPACE                   │
│ CENTER        │                                              │
│               │                                              │
│ EVENT         │                                              │
│ PARTICIPANTS  │                                              │
│ MISSIONS      │                                              │
│ REWARDS       │                                              │
│ GAMES         │                                              │
│ STORYLINE     │                                              │
│ MEDIA         │                                              │
│ REPORTS       │                                              │
│ SETTINGS      │                                              │
│               │                                              │
├───────────────┴──────────────────────────────────────────────┤
│ REALTIME STATUS       STORAGE STATUS       SYSTEM HEALTH     │
└──────────────────────────────────────────────────────────────┘
```

## 4.2. Navigation

Sidebar:

- Command Center.
- Event Control.
- Participants.
- Missions.
- Galactic Rewards.
- Game Arena.
- Storyline.
- Media Library.
- Rankings.
- Reports.
- System Settings.

Navigation phải:
- Có icon.
- Có active indicator.
- Có hover effect.
- Có tooltip khi collapsed.
- Có trạng thái rõ ràng.

## 4.3. Header

Header hiển thị:

- VACIF GALAXY HEROES.
- Current event.
- Event status.
- Realtime connection.
- Admin account.
- Notification.
- Full-screen preview shortcut.

## 4.4. Command Center

Đây là màn hình quan trọng nhất của Admin.

Thiết kế dạng Operations Control Center.

Các khu vực:

### A. Event Overview

Các chỉ số:
- Total Heroes.
- Completed Heroes.
- Remaining Heroes.
- Available Rewards.
- Rewards Awarded.
- Stop Challenge Results.

Dùng large metric cards, không lạm dụng biểu đồ.

### B. Live Stage Monitor

Hiển thị:
- Current scene.
- Current player.
- Current mission.
- Current reward.
- Current game state.
- Presentation connection.

Có preview nhỏ của Presentation.

### C. Stage Controls

Các nút:
- Start Event.
- Pause.
- Resume.
- Emergency Pause.
- Continue.
- Next Player.
- End Event.

Các lệnh quan trọng phải có xác nhận hoặc cảnh báo phù hợp.

### D. Activity Timeline

Hiển thị sự kiện gần nhất:

- Player summoned.
- Mission selected.
- Mission completed.
- Reward reserved.
- Reward revealed.
- Reward awarded.
- Stop Challenge completed.
- Player completed.

### E. System Health

Hiển thị:
- API status.
- WebSocket status.
- JSON storage status.
- Media CDN status.
- Last backup.
- Current version.

## 4.5. Participants Management

Thiết kế bảng quản lý chuyên nghiệp.

Columns:
- Avatar.
- Employee Code.
- Full Name.
- Department.
- Participation.
- Selected Mission.
- Reward.
- Result.

Features:
- Search.
- Filter.
- Sort.
- Pagination.
- CSV Import.
- CSV Export.
- Add Participant.
- Edit Participant.
- View Detail.

Dùng status badge dễ phân biệt.

Không hiển thị quá nhiều thông tin trong một dòng.

## 4.6. Missions Management

Thiết kế dạng Grid Cards.

Mỗi card:
- Mission thumbnail.
- Mission name.
- Short description.
- Status.
- Display order.
- Edit.
- Preview.

Có thể xem trước Mission Card trên Presentation.

## 4.7. Rewards Management

Thiết kế Inventory Console.

Mỗi reward có:
- Image hoặc 3D preview.
- Name.
- Total stock.
- Available.
- Reserved.
- Awarded.
- Status.

Hiển thị thanh tồn kho.

Phân biệt rõ:
- Available.
- Reserved.
- Revealed.
- Awarded.

Không sử dụng hiệu ứng animation làm thay đổi con số nghiệp vụ mà chưa có backend xác nhận.

## 4.8. Storyline Editor

Thiết kế dạng Scene Timeline.

Mỗi scene là một block:

- Scene number.
- Scene title.
- Scene type.
- Enabled status.
- Duration nếu có.
- Admin control type.
- Preview.

Admin có thể:
- Preview scene.
- Activate scene.
- Pause.
- Continue.
- Reorder nếu được phép.
- Configure media.

Không cho phép tùy ý reorder các bước làm phá vỡ state machine nghiệp vụ.

# 5. PRESENTATION — GALACTIC STAGE

## 5.1. Presentation Principles

Presentation phải giống một cinematic experience.

Không giống website.

Không hiển thị:
- Sidebar.
- Navbar.
- Footer.
- CRUD controls.
- Debug information.
- Admin controls.

Các thành phần tương tác phải được thiết kế như một phần của thế giới vũ trụ.

Yêu cầu:
- Full screen.
- 16:9.
- Large typography.
- High contrast.
- Clear focal point.
- Cinematic animation.
- Smooth transitions.
- Mouse interaction.

## 5.2. Persistent Stage UI

Một số thành phần có thể xuất hiện xuyên suốt:

- VACIF logo.
- Event title.
- Scene indicator.
- Subtle cosmic HUD.
- Background music state nếu cần.

Không để HUD làm giảm diện tích nội dung chính.

## 5.3. Scene 01 — Mission Initialization

Visual:

- Không gian sâu.
- Hành tinh lớn ở trung tâm hoặc lệch tâm.
- Các ngôi sao chuyển động.
- Một portal năng lượng.
- VACIF logo xuất hiện.

Animation:

1. Fade in từ black.
2. Starfield xuất hiện.
3. Camera tiến vào không gian.
4. Portal bắt đầu phát sáng.
5. Logo xuất hiện.
6. Title xuất hiện.

Text:

VACIF GALAXY HEROES 2026

AWAKEN THE UNIVERSE

Mood: Epic, mysterious, premium.

## 5.4. Scene 02 — Hero Summoning

Visual:

- Một vòng tròn triệu hồi lớn.
- Nhiều holographic player cards.
- Các card chuyển động quanh một trục không gian.
- Energy beam hội tụ.

Khi backend trả về người chơi:

1. Các card giảm tốc.
2. Camera zoom.
3. Các card biến mất.
4. Một Hero Card xuất hiện.
5. Tên người chơi được reveal.
6. Hiệu ứng ánh sáng nhấn mạnh tên.

Tên người chơi phải là nội dung dễ đọc nhất.

## 5.5. Scene 03 — Hero Arrival

Visual:

- Hero spotlight.
- Circular energy platform.
- Holographic frame.
- Background space arena.

Nội dung:

- PLAYER IDENTIFIED.
- Hero name.
- Department.
- Hero ID nếu cần.

Đây là scene có thể chờ Admin cho phép tiếp tục.

## 5.6. Scene 04 — Mission Selection

Visual:

Các thử thách xuất hiện như những cánh cổng hoặc thiết bị nhiệm vụ.

Mỗi Mission Card:
- 3D frame.
- Thumbnail.
- Mission title.
- Mission description.
- Energy indicator.
- Hover effect.

Interaction:

- Hover: Card phát sáng.
- Click: Card chuyển sang selected state.
- Selected: Camera focus vào card.
- Confirm: Backend xác nhận lựa chọn.
- Success: Card mở ra cinematic transition.

Chỉ cho phép chọn một mission.

## 5.7. Scene 05 — Mission Execution

Visual:

- Mission title.
- Mission objective.
- Instruction panel.
- Central mission visual.

Nếu cần timer:
- Sử dụng countdown rõ ràng.
- Không tự động kết thúc nghiệp vụ nếu chưa có quy tắc.
- Admin có quyền xác nhận hoàn thành.

Khi hoàn thành:

- Energy burst.
- Mission completed.
- Transition sang Reward Selection.

## 5.8. Scene 06 — Galactic Loot Selection

Visual:

Không gian kho báu.

Một số concept có thể sử dụng:
- Cosmic Vault.
- Ancient Artifact.
- Energy Core.
- Dimension Capsule.
- Quantum Treasure.

Mỗi phần thưởng được biểu diễn bằng một vật thể hoặc capsule.

Interaction:

- Hover: Vật thể phát sáng.
- Click: Vật thể được chọn.
- Backend reserve reward.
- Nếu còn hàng: chuyển sang selected state.
- Nếu hết hàng: báo trạng thái và cho phép chọn lại.
- Không cho phép người chơi giữ nhiều reward cùng lúc.

## 5.9. Scene 07 — Reward Reveal

Visual:

- Một capsule ở trung tâm.
- Portal mở ra.
- Ánh sáng chiếu từ bên trong.
- Vật thể phần thưởng xuất hiện.
- Camera orbit nhẹ.

Nội dung:
- REWARD UNLOCKED.
- Reward name.
- Reward image/model.

Sau khi reveal:
- Chờ Admin xác nhận.
- Không tự động chuyển scene khi cần chụp ảnh hoặc trao quà.

## 5.10. Scene 08 — Stop Challenge

Tên concept:

**COSMIC ENERGY REACTOR**

Visual:

- Một reactor 3D lớn ở giữa.
- Các vòng năng lượng xoay quanh.
- Một thanh energy indicator.
- Các con số hiển thị dạng hologram.
- Hiệu ứng năng lượng tăng dần.

UI:

- START.
- STOP.
- CURRENT VALUE.
- TARGET nếu nghiệp vụ có target.
- GAME STATUS.

Interaction:

START:
- Bắt đầu game theo engine đã xác nhận.
- Gửi command đến backend.
- Hiển thị animation đồng bộ.

STOP:
- Gửi lệnh dừng.
- Backend xác nhận kết quả.
- Khóa thao tác sau khi kết quả được chốt.

Result reveal:
- Camera zoom vào reactor.
- Reactor ngừng chuyển động.
- Kết quả xuất hiện.
- Hiệu ứng chiến thắng hoặc kết quả tương ứng.

Không được để animation phía frontend tự quyết định kết quả nghiệp vụ.

## 5.11. Scene 09 — Hero Result

Visual:

- Hero card.
- Reward card.
- Mission badge.
- Stop Challenge result.

Hiển thị rõ:
- Hero name.
- Mission.
- Reward.
- Result.

Có hiệu ứng cinematic ngắn.

## 5.12. Scene 10 — Galactic Ranking

Visual:

- Galactic podium.
- Three champion positions.
- Holographic hero cards.
- Cosmic spotlight.
- Particle celebration.

Top 3 phải được tính từ backend.

Không tính lại điểm trong frontend.

## 5.13. Scene 11 — Mini-Game Arena

Visual:
- Arena environment.
- Game title.
- Game-specific UI.
- Player interaction.

Mỗi mini-game có visual identity riêng nhưng vẫn tuân thủ Design System chung.

## 5.14. Scene 12 — Event Finale

Visual:

- Galaxy background.
- VACIF logo.
- Champions.
- Cosmic explosion.
- Credits hoặc thank-you message.

Text:

"THE UNIVERSE IS YOURS."

"THANK YOU, GALACTIC HEROES."

# 6. MOTION DESIGN SYSTEM

Tạo các nhóm animation tái sử dụng.

### Entrance
- Fade In.
- Slide In.
- Scale In.
- Portal Reveal.
- Hologram Materialize.

### Interaction
- Hover Glow.
- Focus Pulse.
- Selection Lock.
- Energy Charge.
- Button Press.

### Transition
- Portal Transition.
- Camera Fly Through.
- Particle Dissolve.
- Light Sweep.
- Warp Speed.

### Celebration
- Energy Explosion.
- Cosmic Burst.
- Spotlight.
- Champion Reveal.

### Loading
- Orbital Spinner.
- Energy Ring.
- Holographic Progress.

Animation phải có duration, easing và lifecycle rõ ràng.

Không chạy animation vô hạn không cần thiết.

Có cơ chế cleanup để tránh memory leak.

# 7. SOUND DESIGN

Xây dựng Audio Manager.

Nhóm âm thanh:

- Ambient Space.
- Intro Cinematic.
- Portal Activation.
- Hero Summoning.
- Card Selection.
- Mission Complete.
- Reward Reveal.
- Energy Charging.
- Stop Result.
- Champion Reveal.
- Event Finale.

Yêu cầu:
- Điều chỉnh volume.
- Mute/unmute.
- Không tự phát âm thanh ngoài ý muốn khi browser chưa cho phép.
- Preload có kiểm soát.
- Không để âm thanh chồng lấn bất hợp lý.
- Admin có thể quản lý media và cấu hình âm thanh.

# 8. COMPONENT LIBRARY

Xây dựng component tái sử dụng.

Admin:
- CommandHeader.
- GalacticSidebar.
- MetricCard.
- StatusIndicator.
- DataTable.
- FilterToolbar.
- Modal.
- ConfirmDialog.
- SceneTimeline.
- StageMonitor.
- InventoryCard.
- MediaUploader.
- ConnectionStatus.

Presentation:
- CosmicBackground.
- Starfield.
- NebulaLayer.
- GalacticPortal.
- HeroCard.
- MissionCard.
- RewardCapsule.
- EnergyReactor.
- HologramPanel.
- CinematicTitle.
- SceneTransition.
- ParticleEffect.
- AudioController.

Các component phải có props, state và lifecycle rõ ràng.

Không sao chép logic giữa nhiều component.

# 9. RESPONSIVE & DISPLAY

Admin:
- Desktop first.
- Tablet support.
- Sidebar collapse.
- Table overflow handling.

Presentation:
- 16:9 primary target.
- 1920x1080 reference resolution.
- 2560x1440 support.
- 3840x2160 support nếu thiết bị đáp ứng.
- Scale typography và object theo viewport.
- Hỗ trợ full-screen.
- Không hiển thị scroll bar.

Không chỉ đơn thuần scale toàn bộ giao diện bằng CSS transform.

# 10. ACCESSIBILITY & FALLBACK

- Tương phản màu đủ rõ.
- Text có thể đọc từ khoảng cách sân khấu.
- Không dùng màu sắc làm dấu hiệu duy nhất.
- Có fallback khi model 3D lỗi.
- Có fallback khi CDN không truy cập được.
- Có fallback khi WebGL không hỗ trợ.
- Có chế độ giảm hiệu ứng nếu cần.
- Có loading state và error state.

# 11. PERFORMANCE

Mục tiêu:

- Admin UI phản hồi nhanh.
- Presentation duy trì animation mượt.
- Tránh tải toàn bộ 3D assets ngay từ đầu.
- Lazy-load theo scene.
- Dùng compressed textures.
- Tối ưu GLB/GLTF.
- Dispose geometry/material/texture khi không còn sử dụng.
- Hạn chế render loop không cần thiết.
- Có quality presets.

Các mức:
- HIGH.
- MEDIUM.
- LOW.

Admin có thể cấu hình quality cho Presentation trước khi bắt đầu chương trình.

# 12. DESIGN IMPLEMENTATION RULES

1. Không sử dụng UI template phổ thông rồi chỉ đổi màu.
2. Không tạo tất cả màn hình bằng cùng một kiểu card.
3. Không sử dụng gradient tùy tiện.
4. Không thêm hiệu ứng chỉ để trang trí.
5. Không dùng icon emoji làm icon hệ thống chính.
6. Không sử dụng hình ảnh placeholder trong production.
7. Không hardcode media URL.
8. Không để frontend tự quyết định trạng thái nghiệp vụ.
9. Không tạo animation làm sai lệch dữ liệu thật.
10. Không thay đổi Business Rules để phù hợp UI.

Trước khi triển khai:
- Tạo design tokens.
- Tạo typography scale.
- Tạo spacing scale.
- Tạo component inventory.
- Tạo scene storyboard.
- Tạo interaction specifications.
- Tạo responsive rules.

# 13. REQUIRED DESIGN DELIVERABLES

Tạo tài liệu:

```text
docs/design/
  DESIGN-DIRECTION.md
  DESIGN-TOKENS.md
  ADMIN-UI-SPECIFICATION.md
  PRESENTATION-UI-SPECIFICATION.md
  PRESENTATION-STORYBOARD.md
  MOTION-DESIGN-SYSTEM.md
  SOUND-DESIGN.md
  COMPONENT-LIBRARY.md
  RESPONSIVE-SPECIFICATION.md
  PERFORMANCE-GUIDELINES.md
```

# 14. IMPLEMENTATION ORDER

### Design Phase A — Foundation
- Design tokens.
- Fonts.
- Global styles.
- Background system.
- Admin layout.
- Presentation layout.

### Design Phase B — Admin
- Command Center.
- Participants.
- Missions.
- Rewards.
- Storyline.
- Reports.

### Design Phase C — Presentation
- Intro.
- Hero Summoning.
- Hero Arrival.
- Mission Selection.
- Reward Selection.
- Reward Reveal.
- Stop Challenge.
- Ranking.
- Finale.

### Design Phase D — 3D & Motion
- Three.js environment.
- Camera system.
- Particle system.
- 3D assets.
- Scene transitions.
- Sound system.

### Design Phase E — Polish
- Responsive.
- Performance.
- Fallback.
- Accessibility.
- Cross-browser testing.

# 15. ACCEPTANCE CRITERIA

UI/UX chỉ được xem là hoàn thành khi:

- Admin có thể điều khiển sự kiện rõ ràng.
- Presentation không giống website CRUD.
- Hai giao diện có cùng visual identity.
- Scene transitions mượt và có chủ đích.
- Nội dung sân khấu dễ đọc từ xa.
- Người chơi hiểu được cách tương tác mà không cần hướng dẫn dài.
- Các khoảng nghỉ được Admin kiểm soát.
- Hiệu ứng không làm sai lệch nghiệp vụ.
- Không có asset placeholder bị bỏ quên.
- WebGL fallback hoạt động.
- Presentation có hiệu năng ổn định.

**Final Creative Goal:**

VACIF GALAXY HEROES 2026 phải tạo cảm giác như một sự kiện ra mắt vũ trụ siêu anh hùng, kết hợp một trung tâm điều khiển công nghệ cao và một sân khấu điện ảnh tương tác 3D.