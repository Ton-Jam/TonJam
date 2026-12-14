import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";
import PlaylistCard from "@/components/PlaylistCard";
import { CollectionCard } from "@/components/cards/CollectionCard";
import { getPlaceholderImage } from "@/lib/utils";
import HorizontalShelf from "@/components/common/HorizontalShelf";
import VerticalSectionListModal from "@/components/common/VerticalSectionListModal";

export const HomePlaylistsSection: React.FC = () => {
  const navigate = useNavigate();
  const { playlists } = useAudio();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const displayPlaylists = useMemo(() => {
    return playlists && playlists.length > 0 ? playlists : [];
  }, [playlists]);

  const shelfPlaylists = useMemo(() => {
    return displayPlaylists.slice(0, 10);
  }, [displayPlaylists]);

  if (!shelfPlaylists || shelfPlaylists.length === 0) return null;

  return (
    <>
      <HorizontalShelf
        title="Recommended Playlists"
        onSeeAll={() => setIsModalOpen(true)}
      >
        {shelfPlaylists.map((playlist) => (
          <PlaylistCard
            key={playlist.id}
            playlist={playlist}
            variant="default"
            className="w-[138px] sm:w-[156px] md:w-[168px] shrink-0 snap-start"
            onClick={() => navigate(`/playlist/${playlist.id}`)}
          />
        ))}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Recommended Playlists"
        subtitle="Curated music playlists across genres and moods"
        items={displayPlaylists}
        onOpenFullView={() => navigate('/explore/playlists?title=Recommended+Playlists')}
        renderItem={(playlist) => (
          <PlaylistCard
            playlist={playlist}
            variant="default"
            className="w-full"
            onClick={() => navigate(`/playlist/${playlist.id}`)}
          />
        )}
      />
    </>
  );
};

export const HomeCollectionsSection: React.FC = () => {
  const navigate = useNavigate();
  const { collections } = useAudio();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const curatedCollections = useMemo(() => {
    if (!collections || collections.length === 0) return [];
    return collections.map((c) => ({
      id: c.id,
      name: c.name,
      itemCount:
        c.nftIds?.length ||
        (c as any).trackIds?.length ||
        (c as any).itemCount ||
        0,
      coverUrl: c.coverUrl || getPlaceholderImage(`collection-${c.id}`),
    }));
  }, [collections]);

  const shelfCollections = useMemo(() => {
    return curatedCollections.slice(0, 8);
  }, [curatedCollections]);

  if (shelfCollections.length === 0) return null;

  return (
    <>
      <HorizontalShelf
        title="Top Collections"
        onSeeAll={() => setIsModalOpen(true)}
      >
        {shelfCollections.map((col) => (
          <CollectionCard
            key={col.id}
            id={col.id}
            name={col.name}
            itemCount={col.itemCount}
            coverUrl={col.coverUrl}
            className="w-[138px] sm:w-[156px] md:w-[168px] shrink-0 snap-start"
          />
        ))}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Top Collections"
        subtitle="Verified music series and album editions on Grams"
        items={curatedCollections}
        onOpenFullView={() => navigate('/explore/collections?title=Top+Collections')}
        renderItem={(col) => (
          <CollectionCard
            id={col.id}
            name={col.name}
            itemCount={col.itemCount}
            coverUrl={col.coverUrl}
            className="w-full"
          />
        )}
      />
    </>
  );
};

export default HomePlaylistsSection;
