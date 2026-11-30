import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Radio, Users, ChevronRight, MessageSquare, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { collection, onSnapshot, query, limit } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";
import { useAudio } from "@/contexts/AudioContext";

export interface LiveSpaceItem {
  id: string;
  title: string;
  host: string;
  listeners: string;
  status: "LIVE" | "UPCOMING";
}

export const LiveSpacesSection: React.FC<{ spaces?: LiveSpaceItem[] }> = ({ spaces }) => {
  const navigate = useNavigate();
  const { posts = [] } = useAudio();
  const [firestoreSpaces, setFirestoreSpaces] = useState<LiveSpaceItem[]>([]);

  useEffect(() => {
    if (spaces) return;
    const q = query(collection(db, "liveStreams"), limit(5));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: LiveSpaceItem[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const statusRaw = String(data.status || "").toUpperCase();
          if (statusRaw === "LIVE" || statusRaw === "UPCOMING" || data.isLive) {
            items.push({
              id: docSnap.id,
              title: data.title || "Live Audio Room",
              host: data.hostName || data.artistName || data.host || "Artist",
              listeners: String(data.viewersCount ?? data.listeners ?? 0),
              status: statusRaw === "UPCOMING" ? "UPCOMING" : "LIVE",
            });
          }
        });
        setFirestoreSpaces(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "liveStreams");
      }
    );
    return () => unsubscribe();
  }, [spaces]);

  const activeSpaces = spaces ?? firestoreSpaces;
  const featuredFeeds = useMemo(() => {
    if (!Array.isArray(posts)) return [];
    return posts.slice(0, 4);
  }, [posts]);

  return (
    <section className="space-y-2.5 text-left w-full" aria-label="Jam Feeds">
      <div className="flex items-center justify-between px-3">
        <div className="flex items-center gap-2 min-w-0">
          <Radio className="w-4 h-4 text-[#229ED9] shrink-0" />
          <h2 className="text-section-title font-bold text-white truncate">
            Jam Feeds
          </h2>
          {activeSpaces.length > 0 && (
            <span className="text-[9px] text-[#FF3A5C] bg-[#FF3A5C]/15 px-1.5 py-0.5 rounded-[2px] font-bold uppercase tracking-wider shrink-0">
              {activeSpaces.length} Live
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate("/jamspace")}
          className="text-xs font-semibold text-[#229ED9] flex items-center gap-0.5 outline-none cursor-pointer border-0 bg-transparent hover:text-white transition-colors shrink-0"
        >
          Open JamSpace <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Audio Rooms */}
      {activeSpaces.length > 0 && (
        <div className="space-y-1.5 px-3 w-full">
          {activeSpaces.map((room) => (
            <div
              key={room.id}
              onClick={() => navigate("/jamspace")}
              className="p-2.5 sm:p-3 rounded-[2px] border-2 border-[rgba(192,199,212,0.20)] bg-[#0B1424] hover:bg-[#132B49] flex items-center justify-between gap-3 cursor-pointer transition-colors"
            >
              <div className="space-y-0.5 text-left min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#FF3A5C]">
                    {room.status}
                  </span>
                  <span className="text-[10px] text-[#A8B7CC] truncate">
                    {room.host}
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-white leading-tight truncate w-full">
                  {room.title}
                </h4>
                <div className="flex items-center gap-1 text-[10px] text-[#7F91AA]">
                  <Users className="w-3 h-3 text-[#229ED9] shrink-0" />
                  <span className="truncate tabular-nums">
                    {room.listeners} listening
                  </span>
                </div>
              </div>

              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate("/jamspace");
                }}
                className="h-8 bg-[#229ED9] hover:bg-[#1E8EC4] text-white font-bold text-[10px] uppercase tracking-wider px-3.5 rounded-[2px] cursor-pointer border-none shrink-0"
              >
                Join
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Horizontal Jam Feeds Preview */}
      {featuredFeeds.length > 0 ? (
        <div
          className="flex gap-2.5 overflow-x-auto no-scrollbar px-3 pb-1 w-full snap-x snap-mandatory overscroll-x-contain touch-pan-x"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {featuredFeeds.map((post) => {
            const authorName =
              (post as any).user?.name ||
              (post as any).authorName ||
              (post as any).username ||
              "Creator";
            const likesCount = Number((post as any).likes || 0);
            const commentsCount = Number((post as any).commentsCount || 0);
            return (
              <button
                key={post.id}
                type="button"
                onClick={() => navigate(`/post/${post.id}`)}
                className="w-[228px] min-[375px]:w-[248px] shrink-0 snap-start p-3 rounded-[2px] border-2 border-[rgba(192,199,212,0.20)] hover:border-[rgba(192,199,212,0.35)] bg-[#0B1424] hover:bg-[#132B49] text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2 min-w-0 w-full">
                  <span className="text-[11px] font-bold text-white truncate">
                    {authorName}
                  </span>
                  <span className="text-[9px] font-semibold text-[#229ED9] uppercase shrink-0">
                    Jam Feed
                  </span>
                </div>
                <p className="text-xs text-[#C2C7CD] line-clamp-2 leading-snug">
                  {post.content || "Shared a track update on JamSpace."}
                </p>
                <div className="flex items-center gap-3 text-[10px] text-[#7F91AA] tabular-nums pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3 h-3 text-[#229ED9]" />
                    {likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 text-[#A8B7CC]" />
                    {commentsCount}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : activeSpaces.length === 0 ? (
        <div className="px-3 w-full">
          <div
            onClick={() => navigate("/jamspace")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/jamspace");
              }
            }}
            className="p-3 rounded-[2px] border-2 border-[rgba(192,199,212,0.20)] bg-[#0B1424] hover:bg-[#132B49] flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">
                Join the Global JamSpace Feed
              </p>
              <p className="text-[11px] text-[#A8B7CC] truncate mt-0.5">
                Discover music discussions, artist drops, and live audio spaces.
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-[2px] bg-[#229ED9] text-white text-[11px] font-bold shrink-0">
              Explore
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default LiveSpacesSection;
