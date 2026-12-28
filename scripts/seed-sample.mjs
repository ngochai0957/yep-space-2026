#!/usr/bin/env node
/* global console */
/**
 * Development / QA Sample Data Seeder for VACIF GALAXY HEROES 2026.
 * Writes valid JSON envelopes into storage/data/ (gitignored) for local testing.
 * Usage:
 *   node scripts/seed-sample.mjs        # Seed sample data
 *   node scripts/seed-sample.mjs reset  # Reset storage/data/ back to empty state
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const mode = process.argv[2] ?? 'seed';
const storageRoot = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.resolve(process.cwd(), 'storage');
const dataDir = path.join(storageRoot, 'data');

await fs.mkdir(dataDir, { recursive: true });

const now = new Date().toISOString();

async function writeEnvelope(fileName, schemaVersion, data) {
  const envelope = {
    schemaVersion,
    dataVersion: 1,
    updatedAt: now,
    data,
  };
  await fs.writeFile(
    path.join(dataDir, fileName),
    `${JSON.stringify(envelope, null, 2)}\n`,
    'utf8',
  );
}

if (mode === 'reset') {
  const files = [
    ['event.json', 1, {
      eventCode: 'VACIF2026',
      eventName: 'VACIF GALAXY HEROES 2026',
      status: 'DRAFT',
      theme: 'GALACTIC_SCIFI',
      createdAt: now,
      updatedAt: now,
    }],
    ['system-state.json', 2, {
      stateVersion: 0,
      eventStatus: 'DRAFT',
      currentScene: 'MISSION_INITIALIZATION',
      activeEventCode: 'VACIF2026',
      activePlayerSessionId: null,
      activeMiniGameSessionId: null,
      lastCommandId: null,
      emergencyPaused: false,
      emergencyPauseSnapshot: null,
      processedCommandIds: [],
    }],
    ['participants.json', 1, []],
    ['challenges.json', 1, []],
    ['rewards.json', 1, []],
    ['reward-reservations.json', 1, []],
    ['player-sessions.json', 1, []],
    ['stop-challenge-results.json', 1, []],
    ['mini-games.json', 1, []],
    ['mini-game-sessions.json', 1, []],
    ['media-assets.json', 1, []],
    ['audit-logs.json', 1, []],
  ];

  for (const [fileName, schemaVersion, data] of files) {
    await writeEnvelope(fileName, schemaVersion, data);
  }
  console.log(`Reset storage data in ${dataDir} to clean empty state.`);
  process.exit(0);
}

const sampleParticipants = [
  { employeeCode: 'VAC001', fullName: 'Nguyễn Minh Quân', department: 'Engineering' },
  { employeeCode: 'VAC002', fullName: 'Trần Thảo Vy', department: 'Product' },
  { employeeCode: 'VAC003', fullName: 'Lê Hoàng Nam', department: 'Design' },
  { employeeCode: 'VAC004', fullName: 'Phạm Khánh Linh', department: 'Marketing' },
  { employeeCode: 'VAC005', fullName: 'Hoàng Gia Bảo', department: 'Engineering' },
  { employeeCode: 'VAC006', fullName: 'Vũ Ngọc Anh', department: 'Finance' },
  { employeeCode: 'VAC007', fullName: 'Đặng Quốc Huy', department: 'Operations' },
  { employeeCode: 'VAC008', fullName: 'Bùi Thanh Hà', department: 'People & Culture' },
  { employeeCode: 'VAC009', fullName: 'Đỗ Tuấn Kiệt', department: 'Engineering' },
  { employeeCode: 'VAC010', fullName: 'Ngô Phương Nhi', department: 'Product' },
].map((p, idx) => ({
  id: `hero_sample_${String(idx + 1).padStart(2, '0')}`,
  employeeCode: p.employeeCode,
  fullName: p.fullName,
  department: p.department,
  avatarUrl: null,
  active: true,
  participationStatus: 'ELIGIBLE',
  completedSessionId: null,
  createdAt: now,
  updatedAt: now,
}));

const sampleChallenges = [
  {
    id: 'msn_sample_01',
    name: 'Nebula Lightning Trivia',
    description: 'Trả lời nhanh 3 câu hỏi về hành trình VACIF 2026 trong 45 giây.',
    instructions: 'MC đọc 3 câu hỏi trên sân khấu. Người chơi trả lời tối thiểu 2/3 câu đúng để hoàn thành nhiệm vụ.',
    thumbnailUrl: null,
    active: true,
    displayOrder: 1,
    durationSeconds: 45,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'msn_sample_02',
    name: 'Zero-G Charades',
    description: 'Diễn tả 2 từ khoá vũ trụ không dùng lời nói để đồng đội đoán đúng.',
    instructions: 'Chọn 1 đồng đội bên dưới sân khấu hỗ trợ đoán từ khoá hiển thị trên màn hình MC.',
    thumbnailUrl: null,
    active: true,
    displayOrder: 2,
    durationSeconds: 60,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'msn_sample_03',
    name: 'Cosmic Melody Challenge',
    description: 'Nghe 5 giây giai điệu và đoán chính xác tên bài hát hoặc hát tiếp điệp khúc.',
    instructions: 'Âm thanh phát 2 đoạn nhạc bất kỳ; hoàn thành đúng 1 đoạn để vượt qua thử thách.',
    thumbnailUrl: null,
    active: true,
    displayOrder: 3,
    durationSeconds: 40,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'msn_sample_04',
    name: 'Starship Hero Pose',
    description: 'Tạo dáng siêu anh hùng cùng 2 đồng đội bất kỳ và hô khẩu hiệu VACIF 2026.',
    instructions: 'Mời 2 đồng nghiệp lên sân khấu tạo dáng chụp ảnh lưu niệm trong 30 giây.',
    thumbnailUrl: null,
    active: true,
    displayOrder: 4,
    durationSeconds: 30,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'msn_sample_05',
    name: 'Quantum Tongue Twister',
    description: 'Đọc trôi chảy câu thử thách tốc độ ánh sáng trong một hơi thở.',
    instructions: 'Đọc rõ ràng câu thử thách trên thẻ của MC trong thời gian quy định.',
    thumbnailUrl: null,
    active: true,
    displayOrder: 5,
    durationSeconds: 30,
    createdAt: now,
    updatedAt: now,
  },
];

const sampleRewards = [
  {
    id: 'rwd_sample_01',
    name: 'Quantum Core Flagship (Limited x1)',
    description: 'Phần thưởng đặc biệt chỉ có duy nhất 1 đơn vị trong kho để test cơ chế giữ tồn kho cuối cùng.',
    totalQuantity: 1,
  },
  {
    id: 'rwd_sample_02',
    name: 'Nebula Noise-Cancelling Earbuds',
    description: 'Tai nghe chống ồn phiên bản Cosmic.',
    totalQuantity: 2,
  },
  {
    id: 'rwd_sample_03',
    name: 'Starlight Mechanical Keyboard',
    description: 'Bàn phím cơ LED Cyan/Purple.',
    totalQuantity: 3,
  },
  {
    id: 'rwd_sample_04',
    name: 'Orbital Smartwatch Series',
    description: 'Đồng hồ thông minh theo dõi năng lượng.',
    totalQuantity: 3,
  },
  {
    id: 'rwd_sample_05',
    name: 'HyperCharge Powerbank 20,000mAh',
    description: 'Pin dự phòng sạc nhanh năng lượng lõi.',
    totalQuantity: 5,
  },
  {
    id: 'rwd_sample_06',
    name: 'Galactic Mystery Voucher',
    description: 'Phiếu quà tặng bí ẩn VACIF 2026.',
    totalQuantity: 10,
  },
].map((r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  imageUrl: null,
  totalQuantity: r.totalQuantity,
  availableQuantity: r.totalQuantity,
  reservedQuantity: 0,
  revealedQuantity: 0,
  awardedQuantity: 0,
  active: true,
  createdAt: now,
  updatedAt: now,
}));

const sampleMiniGames = [
  {
    id: 'mg_sample_01',
    code: 'COSMIC_QUIZ',
    name: 'Cosmic Speed Quiz',
    description: 'Mini-game đố vui toàn khán phòng (điểm độc lập, không gộp vào Top 3 Stop Challenge).',
    active: true,
    createdAt: now,
  },
  {
    id: 'mg_sample_02',
    code: 'WARP_REACTION',
    name: 'Warp Speed Reaction',
    description: 'Mini-game phản xạ nhanh theo nhóm bàn tiệc.',
    active: true,
    createdAt: now,
  },
];

const sampleMedia = [
  {
    id: 'med_sample_01',
    name: 'VACIF 2026 Logo Vector',
    category: 'IMAGE',
    objectKey: 'brand/vacif-logo-2026.svg',
    url: 'https://cdn.vacif.local/brand/vacif-logo-2026.svg',
    mimeType: 'image/svg+xml',
    sizeBytes: 24500,
    createdAt: now,
  },
  {
    id: 'med_sample_02',
    name: 'Galactic Portal 3D Model',
    category: 'MODEL_3D',
    objectKey: 'models/galactic-portal.glb',
    url: 'https://cdn.vacif.local/models/galactic-portal.glb',
    mimeType: 'model/gltf-binary',
    sizeBytes: 3420000,
    createdAt: now,
  },
  {
    id: 'med_sample_03',
    name: 'Space Ambient BGM',
    category: 'AUDIO',
    objectKey: 'audio/space-ambient-loop.mp3',
    url: 'https://cdn.vacif.local/audio/space-ambient-loop.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 5120000,
    createdAt: now,
  },
];

await writeEnvelope('event.json', 1, {
  eventCode: 'VACIF2026',
  eventName: 'VACIF GALAXY HEROES 2026',
  status: 'DRAFT',
  theme: 'GALACTIC_SCIFI',
  createdAt: now,
  updatedAt: now,
});

await writeEnvelope('system-state.json', 2, {
  stateVersion: 0,
  eventStatus: 'DRAFT',
  currentScene: 'MISSION_INITIALIZATION',
  activeEventCode: 'VACIF2026',
  activePlayerSessionId: null,
  activeMiniGameSessionId: null,
  lastCommandId: null,
  emergencyPaused: false,
  emergencyPauseSnapshot: null,
  processedCommandIds: [],
});

await writeEnvelope('participants.json', 1, sampleParticipants);
await writeEnvelope('challenges.json', 1, sampleChallenges);
await writeEnvelope('rewards.json', 1, sampleRewards);
await writeEnvelope('reward-reservations.json', 1, []);
await writeEnvelope('player-sessions.json', 1, []);
await writeEnvelope('stop-challenge-results.json', 1, []);
await writeEnvelope('mini-games.json', 1, sampleMiniGames);
await writeEnvelope('mini-game-sessions.json', 1, []);
await writeEnvelope('media-assets.json', 1, sampleMedia);
await writeEnvelope('audit-logs.json', 1, [
  {
    id: 'aud_sample_seed',
    timestamp: now,
    actor: 'SYSTEM',
    action: 'SAMPLE_TEST_DATA_SEEDED',
    commandId: null,
    entityType: 'storage',
    entityId: null,
    stateVersion: 0,
    metadata: {
      participants: sampleParticipants.length,
      challenges: sampleChallenges.length,
      rewards: sampleRewards.length,
      miniGames: sampleMiniGames.length,
    },
  },
]);

console.log(
  `Seeded sample test data into ${dataDir}: ` +
    `${sampleParticipants.length} heroes, ${sampleChallenges.length} missions, ` +
    `${sampleRewards.length} rewards (24 total units), ${sampleMiniGames.length} mini-games, ` +
    `${sampleMedia.length} media assets.`,
);
