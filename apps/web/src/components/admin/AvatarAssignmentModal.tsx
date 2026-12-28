import { useState } from 'react';
import { Check, Shield, X } from 'lucide-react';
import type { HeroAvatarAssetRecord, ParticipantRecord } from '@vacif/types';
import { HeroCharacterCard } from '../hero-summoning/HeroCharacterCard';
import { resolveCyberpunkAvatar } from '../hero-summoning/portrait-resolver';

export interface AvatarAssignmentModalProps {
  participant: ParticipantRecord;
  avatars: HeroAvatarAssetRecord[];
  saving: boolean;
  onSave: (avatarAssetId: string) => Promise<void>;
  onClose: () => void;
}

/**
 * Admin Cyberpunk Hero Avatar Assignment Modal:
 * - Visual grid of all standardized Cyberpunk full-helmet hero avatars
 * - Live Stage Hero Card preview on the right
 * - Persists `avatarAssetId` without affecting random probability or scoring
 */
export function AvatarAssignmentModal({
  participant,
  avatars,
  saving,
  onSave,
  onClose,
}: AvatarAssignmentModalProps) {
  const initialAvatar = resolveCyberpunkAvatar(participant, avatars);
  const [selectedId, setSelectedId] = useState<string>(initialAvatar.id);

  const selectedAvatar = avatars.find((a) => a.id === selectedId) ?? initialAvatar;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gán Cyberpunk Hero Avatar"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0B1324] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/12 text-sky-400">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Chọn Cyberpunk Hero Avatar — {participant.fullName}
              </h3>
              <p className="text-xs text-slate-400">
                Nickname: <span className="font-semibold text-slate-200">{participant.employeeCode}</span>{' '}
                • Phòng ban: <span className="text-slate-200">{participant.department}</span> • Chỉ
                thay đổi hiển thị sân khấu, không ảnh hưởng xác suất random.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body: Left Avatar Grid + Right Live Stage Card Preview */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-[1fr_300px]">
          {/* Avatar Grid */}
          <div>
            <p className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Bộ sưu tập Cyberpunk Hero ({avatars.length} nhân vật chuẩn)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {avatars.map((avatar) => {
                const isSelected = avatar.id === selectedId;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => setSelectedId(avatar.id)}
                    className={`group relative overflow-hidden rounded-xl border text-left transition ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/40'
                        : 'border-slate-800 bg-[#080E1C] hover:border-slate-600'
                    }`}
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#060C20]">
                      <img
                        src={avatar.imagePath}
                        alt={avatar.archetype}
                        className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                      />
                      {isSelected && (
                        <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-white shadow-md">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {avatar.archetype}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">{avatar.id}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Hero Card Preview */}
          <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-[#070D1B] p-4">
            <p className="mb-3 text-xs font-semibold tracking-wider text-sky-400 uppercase">
              Xem trước thẻ sân khấu
            </p>
            <div className="relative flex h-[380px] w-[260px] items-center justify-center overflow-hidden">
              <div className="origin-center scale-[0.62]">
                <HeroCharacterCard
                  hero={{
                    id: participant.id,
                    employeeCode: participant.employeeCode,
                    fullName: participant.fullName,
                    department: participant.department,
                    avatarUrl: participant.avatarUrl,
                    avatarAssetId: selectedId,
                  }}
                  index={0}
                  isCenter
                  isHighlighted
                  avatarCatalog={avatars}
                />
              </div>
            </div>
            <div className="mt-2 w-full rounded-lg border border-slate-800 bg-[#0B1324] px-3 py-2 text-center">
              <p className="text-xs font-semibold text-white">{selectedAvatar.archetype}</p>
              <p className="font-mono text-[10px] text-slate-400">
                Asset ID: {selectedAvatar.id} (v{selectedAvatar.version})
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
          >
            Huỷ
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave(selectedId)}
            className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : 'Lưu Cyberpunk Avatar'}
          </button>
        </div>
      </div>
    </div>
  );
}
