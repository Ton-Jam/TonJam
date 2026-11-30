import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSmartRecommendations } from "@/hooks/useSmartRecommendations";
import { recordListeningActivity } from "@/services/recommendationService";
import HorizontalShelf from "@/components/common/HorizontalShelf";
import MusicCard from "@/components/common/MusicCard";
import { getPlaceholderImage } from "@/lib/utils";
import { Track } from "@/types";

export const RecommendedForYouSection: React.FC = () => {
  const navigate = useNavigate();
  const { allTracks, currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const { userProfile } = useAuth();
  const { recommendedTracks } = useSmartRecommendations();

  const tracksToDisplay = useMemo<Track[]>(() => {
    if (recommendedTracks && recommendedTracks.length > 0) {
      return recommendedTracks.slice(0, 12);
    }
    if (allTracks && allTracks.length > 0) {
      return allTracks.slice(0, 12);
    }
    return [];
  }, [recommendedTracks, allTracks]);

  if (tracksToDisplay.length === 0) {
    return null;
  }

  const handlePlay = (track: Track) => {
    if (currentTrack?.id === track.id) {
      togglePlay();
      return;
    }
    playTrack(track);
    if (userProfile?.uid) {
      recordListeningActivity(userProfile.uid, track);
    }
  };

  return (
    <HorizontalShelf
      title="Recommended for You"
      subtitle="Music picked for your next vibe."
      onSeeAll={() =>
        navigate("/explore/tracks?title=Recommended+for+You&filter=recommended")
      }
    >
      {tracksToDisplay.map((track) => {
        const isThisPlaying = currentTrack?.id === track.id && isPlaying;
        const imageUrl = track.coverUrl || getPlaceholderImage(`track-${track.id}`);

        return (
          <MusicCard
            key={`recommended-${track.id}`}
            id={track.id}
            title={track.title}
            artist={track.artist || "Artist"}
            artistVerified={Boolean(track.artistVerified)}
            imageUrl={imageUrl}
            type="track"
            isPlaying={isThisPlaying}
            onPlay={() => handlePlay(track)}
            onClick={() => navigate(`/track/${track.id}`)}
            layout="shelf"
          />
        );
      })}
    </HorizontalShelf>
  );
};

export default RecommendedForYouSection;
