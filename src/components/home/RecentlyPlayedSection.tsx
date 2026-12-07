import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db, auth, handleFirestoreError, OperationType } from "@/lib/firebase";
import { useAudio } from "@/contexts/AudioContext";
import { Track } from "@/types";
import { getPlaceholderImage } from "@/lib/utils";
import HorizontalShelf from "@/components/common/HorizontalShelf";
import MusicCard from "@/components/common/MusicCard";

interface FirestoreHistoryDoc {
  trackId: string;
  title?: string;
  artist?: string;
  artistId?: string;
  genre?: string;
  coverUrl?: string;
  audioUrl?: string;
  duration?: number;
  bpm?: number;
  mood?: string;
  isNFT?: boolean;
  artistVerified?: boolean;
  playCount?: number;
  lastPlayed?: string | number;
}

export const RecentlyPlayedSection: React.FC = () => {
  const navigate = useNavigate();
  const {
    playTrack,
    togglePlay,
    currentTrack,
    isPlaying,
    allTracks,
    recentlyPlayed: sessionRecentlyPlayed,
  } = useAudio();
  const [firestoreHistory, setFirestoreHistory] = useState<FirestoreHistoryDoc[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const currentUserId = auth.currentUser?.uid;

  useEffect(() => {
    if (!currentUserId) {
      setFirestoreHistory([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const historyCol = collection(db, "users", currentUserId, "listeningHistory");
    const q = query(historyCol, orderBy("lastPlayed", "desc"), limit(10));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: FirestoreHistoryDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as FirestoreHistoryDoc;
          items.push({
            trackId: data.trackId || docSnap.id,
            title: data.title || "Untitled Track",
            artist: data.artist || "Unknown Artist",
            artistId: data.artistId || "",
            genre: data.genre || "Electronic",
            coverUrl: data.coverUrl,
            audioUrl: data.audioUrl,
            duration: data.duration,
            bpm: data.bpm,
            mood: data.mood,
            isNFT: data.isNFT,
            artistVerified: data.artistVerified,
            playCount: data.playCount,
            lastPlayed: data.lastPlayed,
          });
        });
        setFirestoreHistory(items);
        setIsLoading(false);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${currentUserId}/listeningHistory`
        );
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUserId]);

  const displayTracks: Track[] = useMemo(() => {
    if (firestoreHistory.length > 0) {
      return firestoreHistory.map((item) => {
        const matched = allTracks.find((t) => t.id === item.trackId);
        if (matched) return matched;

        return {
          id: item.trackId,
          songId: item.trackId,
          title: item.title || "Untitled Track",
          artist: item.artist || "Unknown Artist",
          artistId: item.artistId || "",
          coverUrl: item.coverUrl || "",
          audioUrl: item.audioUrl || "",
          genre: item.genre || "Electronic",
          bpm: item.bpm || 0,
          mood: item.mood || "",
          isNFT: Boolean(item.isNFT),
          artistVerified: Boolean(item.artistVerified),
          playCount: item.playCount || 0,
          createdAt:
            typeof item.lastPlayed === "string"
              ? item.lastPlayed
              : new Date().toISOString(),
        } as Track;
      });
    }

    if (sessionRecentlyPlayed && sessionRecentlyPlayed.length > 0) {
      return sessionRecentlyPlayed.slice(0, 10);
    }

    return [];
  }, [firestoreHistory, allTracks, sessionRecentlyPlayed]);

  if (!isLoading && displayTracks.length === 0) {
    return null;
  }

  if (displayTracks.length === 0) {
    return null;
  }

  return (
    <HorizontalShelf
      title="Recently Played"
      onSeeAll={() =>
        navigate("/explore/tracks?title=Recently+Played&filter=history")
      }
    >
      {displayTracks.map((track) => {
        const isCurrentPlaying = currentTrack?.id === track.id && isPlaying;
        const coverArt = track.coverUrl || getPlaceholderImage(`track-${track.id}`);

        return (
          <MusicCard
            key={`recently-played-${track.id}`}
            id={track.id}
            title={track.title}
            artist={track.artist}
            artistVerified={Boolean(track.artistVerified)}
            imageUrl={coverArt}
            type="track"
            isPlaying={isCurrentPlaying}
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
            layout="shelf"
          />
        );
      })}
    </HorizontalShelf>
  );
};

export default RecentlyPlayedSection;
