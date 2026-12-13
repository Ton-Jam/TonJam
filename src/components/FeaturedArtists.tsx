import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAudio } from '@/contexts/AudioContext';
import ArtistCard from '@/components/ArtistCard';
import { useSmartRecommendations } from '@/hooks/useSmartRecommendations';
import HorizontalShelf from '@/components/common/HorizontalShelf';
import VerticalSectionListModal from '@/components/common/VerticalSectionListModal';

const FeaturedArtists: React.FC = () => {
  const navigate = useNavigate();
  const { artists } = useAudio();
  const { recommendedArtists } = useSmartRecommendations();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const allAvailableArtists = useMemo(() => {
    if (recommendedArtists && recommendedArtists.length > 0) {
      return recommendedArtists;
    }
    return [...(artists || [])].sort((a, b) => (b.followers || 0) - (a.followers || 0));
  }, [recommendedArtists, artists]);

  const featuredArtists = useMemo(() => {
    return allAvailableArtists.slice(0, 10);
  }, [allAvailableArtists]);

  if (!featuredArtists || featuredArtists.length === 0) return null;

  return (
    <>
      <HorizontalShelf
        title="Popular Artists"
        onSeeAll={() => setIsModalOpen(true)}
      >
        {featuredArtists.map((artist) => (
          <ArtistCard
            key={artist.uid}
            artist={artist}
            variant="default"
            className="snap-start"
          />
        ))}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Popular Artists"
        subtitle="Verified music creators and top listeners on TON"
        items={allAvailableArtists}
        onOpenFullView={() => navigate('/explore/artists?title=Popular+Artists&filter=rising')}
        renderItem={(artist) => (
          <ArtistCard
            artist={artist}
            variant="default"
            className="w-full"
          />
        )}
      />
    </>
  );
};

export default FeaturedArtists;
