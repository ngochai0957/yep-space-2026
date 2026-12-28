import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Image, Plus, Trash2 } from 'lucide-react';
import type { MediaAssetRecord, MediaCategory } from '@vacif/types';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { HologramPanel } from '../../components/ui/HologramPanel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { createMediaAsset, deleteMediaAsset, listMediaAssets } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';

const CATEGORIES: MediaCategory[] = ['IMAGE', 'VIDEO', 'AUDIO', 'MODEL_3D', 'TEXTURE'];

export function MediaLibraryPage() {
  const session = useAuthStore((s) => s.session);
  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | MediaCategory>('ALL');

  const [name, setName] = useState('');
  const [category, setCategory] = useState<MediaCategory>('IMAGE');
  const [objectKey, setObjectKey] = useState('');
  const [url, setUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssets(await listMediaAssets());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load media library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await createMediaAsset(session.csrfToken, { name, category, objectKey, url });
      setName('');
      setObjectKey('');
      setUrl('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register media asset');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!session) return;
    try {
      await deleteMediaAsset(session.csrfToken, id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete media asset');
    }
  };

  const visible = filter === 'ALL' ? assets : assets.filter((a) => a.category === filter);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#00E5FF] uppercase">
          Module 09 • Object Storage / CDN Registry
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold tracking-wider text-[#F5F8FF]">
          MEDIA LIBRARY ({assets.length})
        </h1>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      <HologramPanel
        title="Register Object Storage / CDN Asset"
        subtitle="JSON stores metadata, objectKey, and CDN URL only — never large binary payloads"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 md:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Asset Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-xs text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MediaCategory)}
            className="font-mono-tech rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-xs text-[#F5F8FF] outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Object Key (e.g. models/portal.glb)"
            value={objectKey}
            onChange={(e) => setObjectKey(e.target.value)}
            className="font-mono-tech rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-xs text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
          />
          <input
            type="url"
            required
            placeholder="https://cdn.example.com/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-3 py-2 text-xs text-[#F5F8FF] outline-none focus:border-[#00E5FF]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="font-mono-tech inline-flex items-center justify-center gap-2 rounded-sm border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-4 py-2 text-xs font-semibold text-[#00E5FF] uppercase transition hover:bg-[#00E5FF]/25 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Register
          </button>
        </form>
      </HologramPanel>

      <HologramPanel
        title="Registered Assets"
        headerRight={
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="font-mono-tech rounded-sm border border-[#00E5FF]/25 bg-[#050711] px-2.5 py-1 text-xs text-[#F5F8FF]"
          >
            <option value="ALL">ALL CATEGORIES</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
      >
        {loading ? (
          <LoadingState message="Loading media registry..." />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No Media Assets Registered"
            description="Register CDN URLs for VACIF logo, audio BGM/SFX, mission thumbnails, and 3D GLB/GLTF models above."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((asset) => (
              <div key={asset.id} className="galactic-panel flex flex-col justify-between gap-3 rounded-sm p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
                      <Image className="h-3.5 w-3.5 text-[#00E5FF]" /> {asset.name}
                    </span>
                    <StatusBadge label={asset.category} tone="purple" />
                  </div>
                  <p className="font-mono-tech mt-2 truncate text-[11px] text-[#94A3B8]">
                    KEY: {asset.objectKey}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-[#00E5FF]/15 pt-2.5">
                  <a
                    href={asset.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-[#00E5FF] hover:underline"
                  >
                    Open URL <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDelete(asset.id)}
                    className="rounded-sm border border-[#EF4444]/30 p-1 text-[#EF4444] hover:bg-[#EF4444]/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </HologramPanel>
    </div>
  );
}
