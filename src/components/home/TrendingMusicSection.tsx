import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAudio } from '@/contexts/AudioContext';
import MusicCard from '@/components/common/MusicCard';
import HorizontalShelf from '@/components/common/HorizontalShelf';
import VerticalSectionListModal from '@/components/common/VerticalSectionListModal';
import { getPlaceholderImage } from '@/lib/utils';
import { subscribeFeaturedContent } from '@/services/featuredContentService';

export const TrendingMusicSection: React.FC = () => {
  const navigate = useNavigate();
  const { allTracks, currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [curatedTrackIds, setCuratedTrackIds] = useState<string[]>([]);

  useEffect(() => {
    return subscribeFeaturedContent((data) => {
      setCuratedTrackIds(data.featuredTrackIds || []);
    });
  }, []);

  const allTrendingTracks = useMemo(() => {
    if (!allTracks || allTracks.length === 0) return [];
    const sorted = [...allTracks].sort((a, b) => (b.playCount || 0) - (a.playCount || 0));
    if (curatedTrackIds.length === 0) return sorted;
    const rank = new Map(curatedTrackIds.map((id, i) => [id, i]));
    return sorted.sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [allTracks, curatedTrackIds]);

  const trendingTracks = useMemo(() => {
    return allTrendingTracks.slice(0, 10);
  }, [allTrendingTracks]);

  if (!trendingTracks || trendingTracks.length === 0) return null;

  return (
    <>
      <HorizontalShelf
        title="Trending Tracks"
        onSeeAll={() => setIsModalOpen(true)}
      >
        {trendingTracks.map((track: any) => {
          const isThisTrackPlaying = currentTrack?.id === track.id && isPlaying;
          const imageUrl = track.coverUrl || getPlaceholderImage(`track-${track.id}`);

          return (
            <MusicCard
              key={track.id}
              id={track.id}
              title={track.title}
              artist={track.artist || track.artistName || "Artist"}
              artistVerified={Boolean(track.artistVerified)}
              imageUrl={imageUrl}
              type="track"
              isPlaying={isThisTrackPlaying}
              onPlay={() => {
                if (currentTrack?.id === track.id) {
                  togglePlay();
                } else {
                  playTrack(track);
                }
              }}
              layout="shelf"
              onClick={() => {
                if (currentTrack?.id === track.id) {
                  togglePlay();
                } else {
                  playTrack(track);
                }
              }}
            />
          );
        })}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Trending Tracks"
        subtitle="Top-streamed tracks across TonJam this week"
        items={allTrendingTracks}
        onOpenFullView={() => navigate('/explore/tracks?title=Trending+Tracks&filter=trending')}
        renderItem={(track: any) => {
          const isThisTrackPlaying = currentTrack?.id === track.id && isPlaying;
          const imageUrl = track.coverUrl || getPlaceholderImage(`track-${track.id}`);
          return (
            <MusicCard
              id={track.id}
              title={track.title}
              artist={track.artist || track.artistName || "Artist"}
              artistVerified={Boolean(track.artistVerified)}
              imageUrl={imageUrl}
              type="track"
              isPlaying={isThisTrackPlaying}
              onPlay={() => {
                if (currentTrack?.id === track.id) {
                  togglePlay();
                } else {
                  playTrack(track);
                }
              }}
              onClick={() => {
                if (currentTrack?.id === track.id) {
                  togglePlay();
                } else {
                  playTrack(track);
                }
              }}
              layout="grid"
            />
          );
        }}
      />
    </>
  );
};

export default TrendingMusicSection;
