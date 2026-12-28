import type { EventStatus, ParticipationStatus, RewardReservationStatus, SceneCode } from '@vacif/types';

export const SCENE_LABELS: Record<SceneCode, { title: string; hint: string }> = {
  MISSION_INITIALIZATION: {
    title: 'Màn hình mở màn',
    hint: 'Khán giả đang thấy màn hình chào mừng sự kiện.',
  },
  HERO_SUMMONING: {
    title: 'Gọi người chơi ngẫu nhiên',
    hint: 'Bấm nút bên dưới để hệ thống chọn ngẫu nhiên 1 người chơi.',
  },
  HERO_ARRIVAL: {
    title: 'Mời người chơi lên sân khấu',
    hint: 'Chờ người chơi di chuyển lên sân khấu rồi bấm Tiếp tục.',
  },
  MISSION_SELECTION: {
    title: 'Người chơi chọn thử thách',
    hint: 'Người chơi bấm chuột chọn 1 thẻ thử thách trực tiếp trên màn hình chiếu.',
  },
  MISSION_EXECUTION: {
    title: 'Thực hiện thử thách',
    hint: 'Sau khi người chơi hoàn thành trên sân khấu, bấm Xác nhận hoàn thành.',
  },
  GALACTIC_LOOT_SELECTION: {
    title: 'Người chơi chọn quà',
    hint: 'Người chơi bấm chuột chọn 1 phần quà còn hàng trên màn hình chiếu.',
  },
  REWARD_REVEAL: {
    title: 'Mở quà & Trao quà',
    hint: 'Mở hiệu ứng quà trên màn hình, chụp ảnh trao quà rồi xác nhận đã trao.',
  },
  STOP_CHALLENGE: {
    title: 'Trò chơi Stop Challenge',
    hint: 'Người chơi bấm Bắt đầu và Dừng trên màn hình chiếu (mục tiêu 10 giây).',
  },
  HERO_RESULT: {
    title: 'Tổng kết lượt chơi',
    hint: 'Hiển thị kết quả của người chơi trước khi chuyển sang người tiếp theo.',
  },
  NEXT_HERO: {
    title: 'Chuẩn bị lượt tiếp theo',
    hint: 'Sẵn sàng gọi người chơi kế tiếp.',
  },
  GALACTIC_RANKING: {
    title: 'Bảng xếp hạng Top 3',
    hint: 'Trình chiếu Top 3 người đạt điểm Stop Challenge cao nhất.',
  },
  MINI_GAME_ARENA: {
    title: 'Khu vực Mini-game',
    hint: 'Trò chơi phụ độc lập, không cộng điểm vào Top 3.',
  },
  EVENT_FINALE: {
    title: 'Kết thúc chương trình',
    hint: 'Màn hình cảm ơn và bế mạc sự kiện.',
  },
};

export const EVENT_STATUS_LABELS: Record<EventStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Chưa bắt đầu', color: 'bg-slate-800 text-slate-300 border-slate-700' },
  READY: { label: 'Sẵn sàng', color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  RUNNING: { label: 'Đang diễn ra', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  PAUSED: { label: 'Đang tạm dừng', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  COMPLETED: { label: 'Đã kết thúc', color: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  CANCELLED: { label: 'Đã huỷ', color: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

export const PARTICIPATION_LABELS: Record<ParticipationStatus, { label: string; color: string }> = {
  ELIGIBLE: { label: 'Chưa chơi', color: 'bg-slate-800 text-slate-300 border-slate-700' },
  IN_PROGRESS: { label: 'Đang chơi', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  COMPLETED: { label: 'Đã hoàn thành', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export const RESERVATION_LABELS: Record<RewardReservationStatus, { label: string; color: string }> = {
  RESERVED: { label: 'Đã giữ quà', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  REVEALED: { label: 'Đã mở hiệu ứng', color: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  AWARDED: { label: 'Đã trao quà', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};
