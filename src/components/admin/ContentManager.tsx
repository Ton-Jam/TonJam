import React, { useEffect, useState } from 'react';
import {
  Music,
  Users,
  Disc3,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAudio } from '@/contexts/AudioContext';
import { useNFT } from '@/contexts/NFTContext';
import {
  EMPTY_FEATURED_CONTENT,
  saveFeaturedContent,
  subscribeFeaturedContent,
} from '@/services/featuredContentService';
import type { HomepagePromoItem, PlatformFeaturedContent } from '@/types';

export const ContentManager: React.FC = () => {
  const { allTracks = [], artists = [] } = useAudio();
  const { nfts = [] } = useNFT();

  const [state, setState] = useState<PlatformFeaturedContent>(EMPTY_FEATURED_CONTENT);
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [selectedArtistId, setSelectedArtistId] = useState('');
  const [selectedNftId, setSelectedNftId] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [promoTitle, setPromoTitle] = useState('');
  const [promoSubtitle, setPromoSubtitle] = useState('');
  const [promoCta, setPromoCta] = useState('Explore');
  const [promoUrl, setPromoUrl] = useState('/marketplace');

  useEffect(() => {
    const unsub = subscribeFeaturedContent(setState);
    return () => unsub();
  }, []);

  const addId = (field: 'featuredTrackIds' | 'featuredArtistIds' | 'recommendedNftIds', id: string) => {
    if (!id) return;
    setState((prev) => {
      if (prev[field].includes(id)) return prev;
      return { ...prev, [field]: [...prev[field], id].slice(0, 20) };
    });
  };

  const removeId = (field: 'featuredTrackIds' | 'featuredArtistIds' | 'recommendedNftIds', id: string) => {
    setState((prev) => ({ ...prev, [field]: prev[field].filter((x) => x !== id) }));
  };

  const moveId = (
    field: 'featuredTrackIds' | 'featuredArtistIds' | 'recommendedNftIds',
    index: number,
    dir: -1 | 1
  ) => {
    setState((prev) => {
      const next = [...prev[field]];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, [field]: next };
    });
  };

  const addPromo = () => {
    if (!promoTitle.trim()) {
      toast.error('Enter a promotional title.');
      return;
    }
    const item: HomepagePromoItem = {
      id: `promo_${Date.now()}`,
      title: promoTitle.trim(),
      subtitle: promoSubtitle.trim(),
      ctaLabel: promoCta.trim() || 'Explore',
      destinationUrl: promoUrl.trim() || '/marketplace',
      active: true,
      priority: state.homepagePromos.length + 1,
    };
    setState((prev) => ({ ...prev, homepagePromos: [...prev.homepagePromos, item].slice(0, 10) }));
    setPromoTitle('');
    setPromoSubtitle('');
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveFeaturedContent({
        featuredTrackIds: state.featuredTrackIds,
        featuredArtistIds: state.featuredArtistIds,
        recommendedNftIds: state.recommendedNftIds,
        homepagePromos: state.homepagePromos,
      });
      toast.success('Homepage curation saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save curation.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderSlotSection = (
    title: string,
    icon: React.ReactNode,
    field: 'featuredTrackIds' | 'featuredArtistIds' | 'recommendedNftIds',
    options: Array<{ id: string; label: string }>,
    selectedId: string,
    setSelectedId: (val: string) => void
  ) => {
    const labelMap = new Map(options.map((o) => [o.id, o.label]));
    return (
      <div className="rounded-2xl bg-[#121620] p-4 space-y-3">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-sm font-bold text-white">{title}</h3>
          <span className="ml-auto text-[11px] text-white/50 tabular-nums">
            {state[field].length}/20
          </span>
        </div>

        <div className="flex gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-0 flex-1 rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
          >
            <option value="">Select item to feature...</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              addId(field, selectedId);
              setSelectedId('');
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#00B4D8] px-3 py-2 text-xs font-semibold text-[#080D1A]"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>

        <div className="space-y-1.5">
          {state[field].length === 0 ? (
            <p className="rounded-xl bg-[#080D1A] px-3 py-3 text-xs text-white/45">
              Using automatic platform ranking. Add items to pin them to the top.
            </p>
          ) : (
            state[field].map((id, idx) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#080D1A] px-3 py-2"
              >
                <span className="min-w-0 flex-1 truncate text-xs text-white">
                  <span className="mr-2 text-[11px] text-[#00B4D8] tabular-nums">#{idx + 1}</span>
                  {labelMap.get(id) || id}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveId(field, idx, -1)}
                    className="rounded-lg bg-[#182032] p-1 text-white/60 hover:text-white"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveId(field, idx, 1)}
                    className="rounded-lg bg-[#182032] p-1 text-white/60 hover:text-white"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeId(field, id)}
                    className="rounded-lg bg-rose-500/15 p-1 text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 overflow-x-clip">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121620] p-4">
        <div>
          <h2 className="text-base font-bold text-white">Featured Content & Homepage Slots</h2>
          <p className="text-xs text-white/55">
            Curated selections float to the top of homepage shelves with automatic algorithmic fallback.
          </p>
        </div>
        <button
          type="button"
          disabled={isSaving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {isSaving ? 'Saving...' : 'Save Curation'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {renderSlotSection(
          'Featured Tracks',
          <Music className="h-4 w-4 text-[#00B4D8]" />,
          'featuredTrackIds',
          allTracks.map((t) => ({ id: t.id, label: `${t.title} — ${t.artist}` })),
          selectedTrackId,
          setSelectedTrackId
        )}
        {renderSlotSection(
          'Featured Artists',
          <Users className="h-4 w-4 text-[#00B4D8]" />,
          'featuredArtistIds',
          artists.map((a) => ({ id: a.uid, label: a.name })),
          selectedArtistId,
          setSelectedArtistId
        )}
        {renderSlotSection(
          'Recommended NFTs',
          <Disc3 className="h-4 w-4 text-[#00B4D8]" />,
          'recommendedNftIds',
          nfts.map((n) => ({ id: n.id, label: n.title || n.id })),
          selectedNftId,
          setSelectedNftId
        )}
      </div>

      {/* Homepage promotional slots */}
      <div className="rounded-2xl bg-[#121620] p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#00B4D8]" />
          <h3 className="text-sm font-bold text-white">Homepage Promotional Content</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <input
            value={promoTitle}
            onChange={(e) => setPromoTitle(e.target.value)}
            placeholder="Promo headline"
            className="rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
          />
          <input
            value={promoSubtitle}
            onChange={(e) => setPromoSubtitle(e.target.value)}
            placeholder="Short subtitle"
            className="rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
          />
          <input
            value={promoUrl}
            onChange={(e) => setPromoUrl(e.target.value)}
            placeholder="/marketplace"
            className="rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
          />
          <div className="flex gap-2">
            <input
              value={promoCta}
              onChange={(e) => setPromoCta(e.target.value)}
              placeholder="CTA"
              className="min-w-0 flex-1 rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={addPromo}
              className="rounded-xl bg-[#00B4D8] px-3 py-2 text-xs font-semibold text-[#080D1A]"
            >
              Add
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {state.homepagePromos.map((promo) => (
            <div
              key={promo.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#080D1A] px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{promo.title}</p>
                <p className="text-[11px] text-white/50 truncate">
                  {promo.subtitle || promo.ctaLabel} · {promo.destinationUrl}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      homepagePromos: prev.homepagePromos.map((p) =>
                        p.id === promo.id ? { ...p, active: !p.active } : p
                      ),
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                    promo.active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-white/10 text-white/50'
                  }`}
                >
                  {promo.active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      homepagePromos: prev.homepagePromos.filter((p) => p.id !== promo.id),
                    }))
                  }
                  className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ContentManager;
