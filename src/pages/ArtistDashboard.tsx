import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { uploadAudio, uploadCover } from "@/services/storageService";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { collection, getDocs, query, where, onSnapshot } from "firebase/firestore";
import { 
  Music, 
  Gem, 
  User,
  Coins, 
  Upload, 
  Disc,
  LayoutDashboard, 
  ChevronRight,
  Plus,
  ArrowUpRight,
  Activity,
  Rocket,
  Settings,
  TrendingDown,
  TrendingUp,
  BarChart3,
  ExternalLink,
  MessageSquare,
  Send,
  UploadCloud,
  Sparkles,
  Users,
  Lock,
  Globe,
  RefreshCw,
  Play,
  CheckCircle,
  FileText,
  Square,
  CheckSquare,
  Trash2,
  Wand2,
  Percent,
  AlertCircle,
  Check,
  Loader2,
  ImageIcon,
  Handshake,
  Calendar,
  ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PageHeader } from "@/components/layout/PageHeader";
import { BackButton } from "@/components/BackButton";
import { useAudio } from "@/contexts/AudioContext";
import { useAuth } from "@/contexts/AuthContext";
import { getPlaceholderImage } from "@/lib/utils";
import { Artist } from "@/types";
import RoyaltyDashboard from "@/components/RoyaltyDashboard";
import RoyaltyConfigModal from "@/components/RoyaltyConfigModal";
import TrackMonetizationModal from "@/components/TrackMonetizationModal";
import EditMetadataModal from "@/components/EditMetadataModal";
import SponsorshipSubmissionModal from "@/components/SponsorshipSubmissionModal";
import MintTrackNFTModal from "@/components/artist/MintTrackNFTModal";
import { BadgeSystem } from "@/components/BadgeSystem";
import CollectorTier from "@/components/CollectorTier";
import { CollabRequestsManager } from "@/components/CollabRequestsManager";

import SongRequestsTab from "@/components/SongRequestsTab";
import AlbumCard from "@/components/AlbumCard";
import { toast } from "sonner";
import Autoplay from "embla-carousel-autoplay";
import ManageNFTModal from "@/components/ManageNFTModal";
import { ChartAreaInteractive } from "@/components/ChartAreaInteractive";
import DailyStreamsChart from "@/components/DailyStreamsChart";
import ListenerActivityFeed from "@/components/ListenerActivityFeed";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";
import { useArtistAnalytics } from "@/contexts/ArtistAnalyticsContext";

import { FloorPriceChart } from "@/components/FloorPriceChart";
import { StreamingStatsChart } from "@/components/StreamingStatsChart";
import { NFTChart } from "@/components/NFTChart";
import { ArtistAnalyticsChart } from "@/components/ArtistAnalyticsChart";
import CreatorDashboard from "@/components/CreatorDashboard";
import ArtistVerificationSection from "@/components/ArtistVerificationSection";
import MintingStatus from "@/components/MintingStatus";
import LiveTourManager from "@/components/LiveTourManager";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";

const DailyStreamsLineTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const dataPoint = payload[0]?.payload;
    return (
      <div className="bg-[#121824]/95 backdrop-blur-md px-3.5 py-2.5 rounded-xl shadow-2xl text-xs space-y-1.5 select-none pointer-events-none">
        <p className="font-semibold text-white flex items-center justify-between gap-3">
          <span>{label}</span>
          {dataPoint?.hasMilestone && (
            <span className="text-[11px] font-medium text-amber-400">
              Milestone
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Daily Streams:</span>
          <span className="font-mono tabular-nums font-bold text-[#38BDF8]">{payload[0]?.value?.toLocaleString()}</span>
        </div>
        {payload[1] && (
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Listeners:</span>
            <span className="font-mono tabular-nums font-bold text-[#A78BFA]">{payload[1]?.value?.toLocaleString()}</span>
          </div>
        )}
        {dataPoint?.milestoneLabel && (
          <p className="text-[11px] font-medium text-amber-300 pt-1">
            {dataPoint.milestoneLabel}
          </p>
        )}
      </div>
    );
  }
  return null;
};

const NftSalesAreaTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const dataPoint = payload[0]?.payload;
    return (
      <div className="bg-[#121824]/95 backdrop-blur-md px-3.5 py-2.5 rounded-xl shadow-2xl text-xs space-y-1.5 select-none pointer-events-none">
        <p className="font-semibold text-white flex items-center justify-between gap-3">
          <span>{label}</span>
          {dataPoint?.hasMilestone && (
            <span className="text-[11px] font-medium text-amber-400">
              Milestone
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">NFT Volume:</span>
          <span className="font-mono tabular-nums font-bold text-[#FFC857]">{payload[0]?.value?.toLocaleString()} GRAM</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Sales Count:</span>
          <span className="font-mono tabular-nums font-bold text-[#34D399]">{dataPoint?.salesCount || 1}</span>
        </div>
        {dataPoint?.milestoneLabel && (
          <p className="text-[11px] font-medium text-amber-300 pt-1">
            {dataPoint.milestoneLabel}
          </p>
        )}
      </div>
    );
  }
  return null;
};

export default function ArtistDashboard() {
  const navigate = useNavigate();
  const { getEarnings, addNotification, deleteTrack, updateTrack, addUserTrack, addUserNFT, userProfile } = useAudio();
  const { user, isArtist, isAdmin, loading } = useAuth();
  const { 
    timeRange, 
    setTimeRange, 
    streamData, 
    nftSalesData, 
    summary: analyticsSummary, 
    setArtistContextData 
  } = useArtistAnalytics();
  
  // Tabs state
  const [activeTab, setActiveTab] = useState<"overview" | "creator" | "verification" | "sonic" | "analytics" | "nfts" | "fanconnect" | "collections" | "loyalty" | "royalties" | "portfolio" | "collabs" | "tours">("overview");
  const [rechartsTheme, setRechartsTheme] = useState<'dark' | 'neon'>('dark');
  const [isRoyaltyModalOpen, setIsRoyaltyModalOpen] = useState(false);

  const artistDataForRoyalty = useMemo(() => {
    return {
      uid: userProfile?.uid || '',
      name: userProfile?.name || userProfile?.username || 'Verified Creator',
      username: userProfile?.username || '',
      walletAddress: userProfile?.walletAddress || '',
      avatarUrl: userProfile?.avatar || '',
      followers: userProfile?.followers || 0,
      verified: userProfile?.isVerified || false,
      isVerifiedArtist: userProfile?.isVerifiedArtist || false,
      royaltyConfig: userProfile?.royaltyConfig ? {
        streamingSplits: userProfile.royaltyConfig.streamingSplits || [],
        nftSaleSplits: userProfile.royaltyConfig.nftSaleSplits || [],
        streamingPercentage: 0.05,
        nftSaleShare: 0.10,
      } : {
        streamingSplits: [{ address: userProfile?.walletAddress || '', percentage: 1.0, label: 'Main Artist' }],
        nftSaleSplits: [{ address: userProfile?.walletAddress || '', percentage: 1.0, label: 'Main Artist' }],
        streamingPercentage: 0.05,
        nftSaleShare: 0.10,
      },
      earnings: {
        streaming: userProfile?.streamingEarnings || 0,
        nftSales: userProfile?.nftEarnings || 0,
        total: userProfile?.earnings || 0,
      }
    } as Artist;
  }, [userProfile]);

  // Bulk Selection States
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [bulkProcessingMsg, setBulkProcessingMsg] = useState("");

  // Core Data States
  const [nfts, setNFTs] = useState<any[]>([]);
  const [tracks, setTracks] = useState<any[]>([]);
  const [albums, setAlbums] = useState<any[]>([]);
  const [earnings, setEarnings] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Sync artist data with ArtistAnalyticsProvider
  useEffect(() => {
    if (user?.uid || tracks.length > 0 || nfts.length > 0) {
      setArtistContextData({
        artistId: user?.uid,
        artistName: userProfile?.name || userProfile?.username,
        tracks,
        nfts,
      });
    }
  }, [user?.uid, userProfile?.name, userProfile?.username, tracks, nfts, setArtistContextData]);

  const total30dStreams = useMemo(() => {
    return streamData.reduce((acc, curr) => acc + curr.streams, 0);
  }, [streamData]);

  const avgDailyStreams = useMemo(() => {
    if (streamData.length === 0) return 0;
    return Math.round(total30dStreams / streamData.length);
  }, [streamData, total30dStreams]);

  const peakDay = useMemo(() => {
    if (streamData.length === 0) return { date: 'N/A', streams: 0 };
    return streamData.reduce((max, curr) => (curr.streams > max.streams ? curr : max), streamData[0]);
  }, [streamData]);

  // Modal Configuration States
  const [selectedTrackForConfig, setSelectedTrackForConfig] = useState<any | null>(null);
  const [selectedNFTForManage, setSelectedNFTForManage] = useState<any | null>(null);
  const [selectedTrackForMetadata, setSelectedTrackForMetadata] = useState<any | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [isSponsorshipModalOpen, setIsSponsorshipModalOpen] = useState(false);
  const [isEditMetadataOpen, setIsEditMetadataOpen] = useState(false);
  const [trackToMint, setTrackToMint] = useState<any | null>(null);
  const [isMintTrackModalOpen, setIsMintTrackModalOpen] = useState(false);

  // Dynamic Upload Simulator State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadGenre, setUploadGenre] = useState("Electronic");

  // Enhanced upload states for real-time validation and IPFS metadata progress
  const [uploadAudioFile, setUploadAudioFile] = useState<File | null>(null);
  const [uploadCoverFile, setUploadCoverFile] = useState<File | null>(null);
  const [uploadCoverPreview, setUploadCoverPreview] = useState<string | null>(null);
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'validating' | 'pinning_audio' | 'pinning_metadata' | 'blockchain_sync' | 'success'>('idle');
  const [uploadErrors, setUploadErrors] = useState<{ title?: string; genre?: string; audio?: string; cover?: string }>({});
  const [isUploadFormTouched, setIsUploadFormTouched] = useState({ title: false, genre: false, audio: false, cover: false });

  // Real-time validation
  useEffect(() => {
    const errors: { title?: string; genre?: string; audio?: string; cover?: string } = {};

    if (isUploadFormTouched.title || uploadTitle.length > 0) {
      if (!uploadTitle.trim()) {
        errors.title = "Track title is required";
      } else if (uploadTitle.trim().length < 3) {
        errors.title = "Title must be at least 3 characters";
      }
    }

    if (isUploadFormTouched.genre) {
      if (!uploadGenre) {
        errors.genre = "Please select a genre";
      }
    }

    if (uploadAudioFile) {
      const allowedAudio = ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'];
      const fileExt = uploadAudioFile.name.split('.').pop()?.toLowerCase() || '';
      if (uploadAudioFile.size > 50 * 1024 * 1024) {
        errors.audio = "File size exceeds 50MB boundary limit";
      } else if (!allowedAudio.includes(fileExt)) {
        errors.audio = `Unsupported format. Allowed: ${allowedAudio.join(', ')}`;
      }
    } else if (isUploadFormTouched.audio) {
      errors.audio = "Audio recording file is required";
    }

    if (uploadCoverFile) {
      const allowedImages = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
      const fileExt = uploadCoverFile.name.split('.').pop()?.toLowerCase() || '';
      if (uploadCoverFile.size > 10 * 1024 * 1024) {
        errors.cover = "Image size exceeds 10MB boundary limit";
      } else if (!allowedImages.includes(fileExt)) {
        errors.cover = `Unsupported format. Allowed: ${allowedImages.join(', ')}`;
      }
    } else if (isUploadFormTouched.cover) {
      errors.cover = "Cover art image is required";
    }

    setUploadErrors(errors);
  }, [uploadTitle, uploadGenre, uploadAudioFile, uploadCoverFile, isUploadFormTouched]);

  // Enhanced upload drag-and-drop states & refs
  const audioFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [isAudioDragging, setIsAudioDragging] = useState(false);
  const [isCoverDragging, setIsCoverDragging] = useState(false);

  const handleAudioFileSelect = (file: File) => {
    setIsUploadFormTouched(prev => ({ ...prev, audio: true }));
    setUploadAudioFile(file);
    if (!uploadTitle.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      setUploadTitle(baseName);
      setIsUploadFormTouched(prev => ({ ...prev, title: true }));
    }
  };

  const handleCoverFileSelect = (file: File) => {
    setIsUploadFormTouched(prev => ({ ...prev, cover: true }));
    setUploadCoverFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadCoverPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleAudioDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsAudioDragging(true);
    } else if (e.type === "dragleave") {
      setIsAudioDragging(false);
    }
  };

  const handleAudioDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAudioDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleAudioFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleCoverDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsCoverDragging(true);
    } else if (e.type === "dragleave") {
      setIsCoverDragging(false);
    }
  };

  const handleCoverDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsCoverDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleCoverFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Fan Direct Messaging States
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [newMessageText, setNewMessageText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [conversations, setConversations] = useState<any[]>([]);

  // Exclusive Drops States
  const [exclusiveDrops, setExclusiveDrops] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem("tonjam_exclusive_drops");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [newDropTitle, setNewDropTitle] = useState("");
  const [newDropDesc, setNewDropDesc] = useState("");
  const [newDropGating, setNewDropGating] = useState("NFT Holders Only");
  const [newDropType, setNewDropType] = useState("Audio Stem (.wav)");

  // NFT Sales Tracker State
  const [nftSales, setNftSales] = useState<any[]>([]);

  // Previous stream counters reference
  const tracksPrevStatsRef = useRef<Record<string, { playCount: number; likes: number }>>({});
  const isInitialLoadRef = useRef(true);

  // Synced state tracking values
  useEffect(() => {
    if (!loading && (!user || (!isArtist && !isAdmin))) {
      navigate('/');
      return;
    }

    if (!user) return;

    fetchStaticData();

    // Live snap for tracks
    const tracksQuery = query(collection(db, "tracks"), where("artistId", "==", user.uid));
    setIsLoading(true);

    const unsubscribeTracks = onSnapshot(tracksQuery, (snapshot) => {
      const tracksData: any[] = [];
      snapshot.forEach((doc) => {
        const data = { id: doc.id, ...doc.data() };
        tracksData.push(data);
      });

      if (!isInitialLoadRef.current) {
        tracksData.forEach(track => {
          const prev = tracksPrevStatsRef.current[track.id];
          const currentPlayCount = track.playCount || 0;
          const currentLikes = track.likes || 0;

          if (prev) {
            if (currentPlayCount > prev.playCount) {
              const diff = currentPlayCount - prev.playCount;
              addNotification(`Your track "${track.title}" received ${diff > 1 ? `${diff} new streams` : 'a new stream'}! 🎵`, 'success');
            }
            if (currentLikes > prev.likes) {
              const diff = currentLikes - prev.likes;
              addNotification(`Your track "${track.title}" received ${diff > 1 ? `${diff} new likes` : 'a new like'}! ❤️`, 'success');
            }
          }
        });
      }

      tracksData.forEach(track => {
        tracksPrevStatsRef.current[track.id] = {
          playCount: track.playCount || 0,
          likes: track.likes || 0
        };
      });

      isInitialLoadRef.current = false;
      setTracks(tracksData);
      
      setIsLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'tracks');
      setIsLoading(false);
    });

    return () => {
      unsubscribeTracks();
    };
  }, [user, isArtist, isAdmin, loading, navigate]);

  const fetchStaticData = async () => {
    try {
      if (!user) return;
      
      // Albums
      try {
        const albumsQuery = query(collection(db, "albums"), where("artistId", "==", user.uid));
        const albumSnap = await getDocs(albumsQuery);
        setAlbums(albumSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch {
        setAlbums([]);
      }

      // NFTs
      const nftSnap = await getDocs(
        query(collection(db, "nfts"), where("artistId", "==", user.uid))
      );
      const nftData = nftSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setNFTs(nftData);

      // NFT Sales (query authentic marketplace sales)
      try {
        const salesSnap = await getDocs(
          query(collection(db, "nft_sales"), where("artistId", "==", user.uid))
        );
        if (!salesSnap.empty) {
          setNftSales(salesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } else {
          setNftSales([]);
        }
      } catch {
        setNftSales([]);
      }

      // Earnings
      const totalEarnings = await getEarnings(user.uid);
      setEarnings(totalEarnings);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'artist-dashboard-static');
    }
  };

  const mintNFT = (trackId: string) => {
    const track = tracks.find(t => t.id === trackId);
    if (track) {
      setTrackToMint(track);
      setIsMintTrackModalOpen(true);
    }
  };

  const handleBulkMint = () => {
    const tracksToMint = tracks.filter(t => selectedTrackIds.includes(t.id) && !t.isNFT);
    if (tracksToMint.length === 0) {
      toast.warning("No eligible unminted tracks selected to mint");
      addNotification("No eligible unminted tracks selected", "warning");
      return;
    }

    setTrackToMint(tracksToMint[0]);
    setIsMintTrackModalOpen(true);
  };

  const handleBulkDelete = async () => {
    if (selectedTrackIds.length === 0) {
      addNotification("No tracks selected for deletion", "warning");
      return;
    }

    setIsBulkProcessing(true);
    setBulkProcessingMsg(`Purging ${selectedTrackIds.length} selective records from IPFS indexes...`);

    try {
      for (let i = 0; i < selectedTrackIds.length; i++) {
        const trackId = selectedTrackIds[i];
        await deleteTrack(trackId);
      }
      addNotification(`Batch metadata purge of ${selectedTrackIds.length} items complete!`, "success");
      setSelectedTrackIds([]);
    } catch (err) {
      addNotification("Batch delete encountered an error.", "error");
    } finally {
      setIsBulkProcessing(false);
      setBulkProcessingMsg("");
    }
  };

  const openConfig = (track: any) => {
    setSelectedTrackForConfig(track);
    setIsConfigModalOpen(true);
  };

  const openEditMetadata = (track: any) => {
    setSelectedTrackForMetadata(track);
    setIsEditMetadataOpen(true);
  };

  // Upload track with validation, storage upload and Firestore sync
  const handleSimulatedUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Touch all fields to trigger validations and display feedback
    setIsUploadFormTouched({ title: true, genre: true, audio: true, cover: true });

    const errors: { title?: string; genre?: string; audio?: string; cover?: string } = {};
    if (!uploadTitle.trim()) {
      errors.title = "Track title is required";
    } else if (uploadTitle.trim().length < 3) {
      errors.title = "Title must be at least 3 characters";
    }
    
    if (!uploadGenre) {
      errors.genre = "Please select a genre";
    }
    
    if (!uploadAudioFile) {
      errors.audio = "Audio recording file is required";
    } else {
      const allowedAudio = ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'];
      const fileExt = uploadAudioFile.name.split('.').pop()?.toLowerCase() || '';
      if (uploadAudioFile.size > 50 * 1024 * 1024) {
        errors.audio = "File size exceeds 50MB boundary limit";
      } else if (!allowedAudio.includes(fileExt)) {
        errors.audio = "Unsupported audio format";
      }
    }

    if (!uploadCoverFile) {
      errors.cover = "Cover art image is required";
    } else {
      const allowedImages = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
      const fileExt = uploadCoverFile.name.split('.').pop()?.toLowerCase() || '';
      if (uploadCoverFile.size > 10 * 1024 * 1024) {
        errors.cover = "Image size exceeds 10MB boundary limit";
      } else if (!allowedImages.includes(fileExt)) {
        errors.cover = "Unsupported image format";
      }
    }

    if (Object.keys(errors).length > 0) {
      setUploadErrors(errors);
      addNotification("Please correct the form errors before publishing.", "warning");
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    setUploadPhase('validating');

    try {
      setUploadPhase('pinning_audio');
      setUploadProgress(30);
      const audioRes = await uploadAudio(uploadAudioFile, (prog) => {
        setUploadProgress(Math.floor(20 + prog * 0.4));
      });

      setUploadPhase('pinning_metadata');
      setUploadProgress(65);
      const coverRes = await uploadCover(uploadCoverFile, (prog) => {
        setUploadProgress(Math.floor(60 + prog * 0.25));
      });

      setUploadPhase('blockchain_sync');
      setUploadProgress(90);

      const trackId = `track-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
      const newTrackObj: any = {
        id: trackId,
        songId: trackId,
        title: uploadTitle.trim(),
        artist: userProfile?.name || user?.displayName || "Artist",
        artistName: userProfile?.name || user?.displayName || "Artist",
        artistId: user?.uid || userProfile?.uid,
        genre: uploadGenre,
        audioUrl: audioRes.downloadUrl,
        coverUrl: coverRes.downloadUrl,
        playCount: 0,
        likes: 0,
        isNFT: false,
        createdAt: new Date().toISOString()
      };

      await addUserTrack(newTrackObj);
      setUploadPhase('success');
      setUploadProgress(100);

      addNotification(`"${uploadTitle}" has been successfully published! 🎵`, "success");

      // Reset form fields and validation states
      setUploadTitle("");
      setUploadGenre("Electronic");
      setUploadAudioFile(null);
      setUploadCoverFile(null);
      setUploadCoverPreview(null);
      setIsUploadFormTouched({ title: false, genre: false, audio: false, cover: false });
    } catch (err: any) {
      console.error(err);
      addNotification(err?.message || "Upload failed. Please try again or use the full Forge Studio (/upload).", "error");
    } finally {
      setIsUploading(false);
      setUploadPhase('idle');
      setUploadProgress(0);
    }
  };

  // Direct messaging action
  const handleSendMessage = () => {
    if (!newMessageText.trim() || !activeConvoId) return;

    const messageText = newMessageText.trim();
    setNewMessageText("");

    // Append artist text to local state
    setConversations(prev => prev.map(c => {
      if (c.id === activeConvoId) {
        return {
          ...c,
          messages: [
            ...c.messages,
            { sender: "artist", text: messageText, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }
          ]
        };
      }
      return c;
    }));
  };

  // Share special perk / drops form
  const handlePostDrop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDropTitle.trim() || !newDropDesc.trim()) {
      addNotification("Please complete all exclusive drop form fields.", "warning");
      return;
    }

    const newDropObj = {
      id: `new-drop-${Date.now()}`,
      title: newDropTitle,
      description: newDropDesc,
      gating: newDropGating,
      downloads: 0,
      date: "Just Now",
      type: newDropType
    };

    const nextDrops = [newDropObj, ...exclusiveDrops];
    setExclusiveDrops(nextDrops);
    try {
      localStorage.setItem("tonjam_exclusive_drops", JSON.stringify(nextDrops));
    } catch (err) {
      console.error(err);
    }

    addNotification(`Exclusive Drop "${newDropTitle}" successfully created for your target audience! 🔐✨`, "success");
    setNewDropTitle("");
    setNewDropDesc("");
  };

  const activeConvo = useMemo(() => {
    return conversations.find(c => c.id === activeConvoId);
  }, [conversations, activeConvoId]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#080D1A] text-slate-100 pb-28 relative overflow-x-clip">
      <PageHeader
        title="Artist Dashboard"
        showBack={true}
        rightContent={
          <button
            type="button"
            onClick={() => navigate("/artist-studio")}
            className="min-w-[40px] min-h-[40px] p-2 -mr-2 rounded-full text-[#38BDF8] hover:text-white hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center cursor-pointer border-0 outline-none"
            title="Open Artist Studio"
            aria-label="Open Artist Studio"
          >
            <Wand2 className="w-5 h-5" />
          </button>
        }
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 space-y-6">
        
        {/* Artist Hub Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#121824] p-5 sm:p-6 rounded-2xl shadow-xl shadow-black/25">
          <div className="space-y-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Artist Hub
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Manage your catalog, royalties, NFT releases, and fan community.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/artist-studio")}
              className="min-h-[40px] px-4 py-2 bg-[#182032] hover:bg-[#1E293B] text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border-0 outline-none focus-visible:ring-2 focus-visible:ring-[#0088CC]/60"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#38BDF8]" /> Artist Studio
            </button>
            <button
              type="button"
              onClick={() => navigate("/create-album")}
              className="min-h-[40px] px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border-0 outline-none focus-visible:ring-2 focus-visible:ring-purple-400/60"
            >
              <Disc className="w-3.5 h-3.5" /> Create Album
            </button>
            <button
              type="button"
              onClick={() => navigate("/upload")}
              className="min-h-[40px] px-4 py-2 bg-[#0088CC] hover:bg-[#0077B3] text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border-0 outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Track
            </button>
          </div>
        </div>

        {/* Single-Line Scrollable Workspace Tab Bar */}
        <div className="flex items-center gap-1 p-1.5 bg-[#121824] rounded-2xl overflow-x-auto no-scrollbar">
          {([
            { id: "overview", label: "Overview", icon: LayoutDashboard },
            { id: "creator", label: "Creator Hub", icon: Activity },
            { id: "verification", label: "Verification", icon: ShieldCheck },
            { id: "sonic", label: "Library", icon: Music },
            { id: "analytics", label: "Analytics", icon: BarChart3 },
            { id: "nfts", label: "NFT Sales", icon: Gem },
            { id: "fanconnect", label: "Fan Connect", icon: MessageSquare },
            { id: "royalties", label: "Royalties", icon: Percent },
            { id: "loyalty", label: "Loyalty", icon: Sparkles },
            { id: "portfolio", label: "Portfolio", icon: User },
            { id: "collabs", label: "Collabs", icon: Handshake },
            { id: "tours", label: "Live Tour", icon: Calendar },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-0 outline-none focus-visible:ring-2 focus-visible:ring-[#0088CC]/60 ${
                  isActive
                    ? "bg-[#1D273B] text-white"
                    : "bg-transparent text-slate-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#38BDF8]" : "opacity-75"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Tab Contents Panel */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-6"
          >
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <>
                {/* KPI Summary Row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-[#121824] p-4 sm:p-5 rounded-2xl space-y-1">
                    <p className="text-xs font-medium text-slate-400">Total Tracks</p>
                    <h3 className="text-2xl font-bold font-mono tabular-nums text-white">{tracks.length}</h3>
                  </div>

                  <div className="bg-[#121824] p-4 sm:p-5 rounded-2xl space-y-1">
                    <p className="text-xs font-medium text-slate-400">Minted NFTs</p>
                    <h3 className="text-2xl font-bold font-mono tabular-nums text-[#A78BFA]">{nfts.length}</h3>
                  </div>

                  <div className="bg-[#121824] p-4 sm:p-5 rounded-2xl space-y-1">
                    <p className="text-xs font-medium text-slate-400">30-Day Streams</p>
                    <h3 className="text-2xl font-bold font-mono tabular-nums text-[#38BDF8]">{total30dStreams.toLocaleString()}</h3>
                  </div>

                  <div className="bg-[#121824] p-4 sm:p-5 rounded-2xl space-y-1">
                    <p className="text-xs font-medium text-slate-400">Royalties (GRAM)</p>
                    <h3 className="text-2xl font-bold font-mono tabular-nums text-amber-400">{earnings.toFixed(2)}</h3>
                  </div>
                </div>

                {/* Real-time Pending Minting Status */}
                <MintingStatus />

                {/* Date Range Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-white">Performance Overview</h2>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121824]">
                    {[
                      { id: '30d', label: 'Last 30 days' },
                      { id: '90d', label: 'Last 90 days' },
                      { id: 'all', label: 'All-time' },
                    ].map((range) => {
                      const isActive = timeRange === range.id;
                      return (
                        <button
                          key={range.id}
                          type="button"
                          onClick={() => setTimeRange(range.id as any)}
                          className={`min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border-0 outline-none select-none ${
                            isActive
                              ? 'bg-[#0088CC] text-white'
                              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          {range.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {/* Daily Streams LineChart */}
                  <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-sm font-bold text-white">Daily Streams</h3>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-xs font-medium text-[#38BDF8]">
                            {timeRange === '30d' ? '30D' : timeRange === '90d' ? '90D' : 'All-Time'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Stream playback velocity across the selected period
                        </p>
                      </div>

                      <div className="flex items-center gap-5 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-medium text-slate-400">Total</p>
                          <p className="text-base font-bold text-white font-mono tabular-nums">
                            {streamData.reduce((acc, curr) => acc + curr.streams, 0).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-medium text-slate-400">Daily Avg</p>
                          <p className="text-base font-bold text-[#38BDF8] font-mono tabular-nums">
                            {Math.round(streamData.reduce((acc, curr) => acc + curr.streams, 0) / (streamData.length || 1)).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={streamData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            stroke="none" 
                            tickLine={false} 
                            axisLine={false} 
                            tick={{ fill: '#94A3B8', fontSize: 10 }}
                            interval={timeRange === '30d' ? 3 : 1}
                          />
                          <YAxis 
                            stroke="none" 
                            tickLine={false} 
                            axisLine={false} 
                            tick={{ fill: '#94A3B8', fontSize: 10 }}
                            tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                          />
                          <RechartsTooltip content={<DailyStreamsLineTooltip />} />
                          <Line
                            type="monotone"
                            dataKey="streams"
                            name="Daily Streams"
                            stroke="#229ED9"
                            strokeWidth={2.5}
                            dot={false}
                            activeDot={{ r: 5, fill: "#229ED9", stroke: "#080D1A", strokeWidth: 2 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="listeners"
                            name="Unique Listeners"
                            stroke="#9B7CFF"
                            strokeWidth={1.5}
                            strokeDasharray="3 3"
                            dot={false}
                            activeDot={{ r: 4, fill: "#9B7CFF", stroke: "#080D1A", strokeWidth: 2 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* NFT Sales Volume AreaChart */}
                  <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-sm font-bold text-white">NFT Sales Volume</h3>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-xs font-medium text-[#FFC857]">GRAM</span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Primary and secondary marketplace sales volume
                        </p>
                      </div>

                      <div className="flex items-center gap-5 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-medium text-slate-400">Volume</p>
                          <p className="text-base font-bold text-[#FFC857] font-mono tabular-nums">
                            {nftSalesData.reduce((acc, curr) => acc + curr.volumeTON, 0).toFixed(1)} GRAM
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-medium text-slate-400">Sales</p>
                          <p className="text-base font-bold text-[#34D399] font-mono tabular-nums">
                            {nftSalesData.reduce((acc, curr) => acc + curr.salesCount, 0)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={nftSalesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="nftVolumeAreaGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#FFC857" stopOpacity={0.4} />
                              <stop offset="95%" stopColor="#FFC857" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            stroke="none" 
                            tickLine={false} 
                            axisLine={false} 
                            tick={{ fill: '#94A3B8', fontSize: 10 }}
                            interval={timeRange === '30d' ? 3 : 1}
                          />
                          <YAxis 
                            stroke="none" 
                            tickLine={false} 
                            axisLine={false} 
                            tick={{ fill: '#94A3B8', fontSize: 10 }}
                            tickFormatter={(val) => `${val}`}
                          />
                          <RechartsTooltip content={<NftSalesAreaTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="volumeTON"
                            name="NFT Volume (GRAM)"
                            stroke="#FFC857"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#nftVolumeAreaGradient)"
                            activeDot={{ r: 5, fill: "#FFC857", stroke: "#080D1A", strokeWidth: 2 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Activity & Audience Requests */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  <div className="bg-[#121824] p-5 rounded-2xl">
                    <ListenerActivityFeed tracks={tracks} />
                  </div>

                  <div className="bg-[#121824] p-5 rounded-2xl space-y-3">
                    <h2 className="text-sm font-bold text-white">Audience Requests</h2>
                    <SongRequestsTab artistId={user.uid} isOwnProfile={true} />
                  </div>
                </div>
              </>
            )}

            {/* CREATOR DASHBOARD TAB */}
            {activeTab === "creator" && (
              <CreatorDashboard />
            )}

            {/* ARTIST VERIFICATION TAB */}
            {activeTab === "verification" && (
              <ArtistVerificationSection />
            )}

            {/* SONIC TAB */}
            {activeTab === "sonic" && (
              <div className="space-y-6">
                {/* Enhanced Upload Form inside Quick Track Upload */}
                <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl relative overflow-hidden">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-5">
                    <div className="space-y-0.5">
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <UploadCloud className="w-4 h-4 text-[#38BDF8]" /> Quick Track Upload
                      </h3>
                      <p className="text-xs text-slate-400">
                        Upload a single track directly to your library. For NFT minting, use Artist Studio.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/artist-studio')}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#182032] hover:bg-[#1E293B] text-xs font-semibold text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer border-0 outline-none"
                    >
                      Open Artist Studio
                    </button>
                  </div>
                  
                  {isUploading ? (
                    <div className="grid grid-cols-1 gap-6 py-6 transition-all duration-300">
                      <div className="bg-black/40 p-6 rounded-2xl flex flex-col justify-center items-center py-10">
                        <div className="w-20 h-20 relative flex items-center justify-center mb-6">
                          {/* Circular progress SVG */}
                          <svg className="w-full h-full transform -rotate-90">
                            <circle
                              cx="40"
                              cy="40"
                              r="34"
                              className="stroke-white/5 fill-none"
                              strokeWidth="4"
                            />
                            <circle
                              cx="40"
                              cy="40"
                              r="34"
                              className="stroke-cyan-400 fill-none transition-all duration-150 ease-out"
                              strokeWidth="4"
                              strokeDasharray="213.6"
                              strokeDashoffset={213.6 - (213.6 * uploadProgress) / 100}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            {uploadPhase === 'success' ? (
                              <CheckCircle className="w-8 h-8 text-emerald-400" />
                            ) : (
                              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
                            )}
                          </div>
                        </div>

                        <div className="text-center space-y-1.5 max-w-sm mb-6">
                          <h4 className="text-xs font-black uppercase tracking-widest text-white">
                            {uploadPhase === 'validating' && "Authenticating Artifact..."}
                            {uploadPhase === 'pinning_audio' && "Pinning Audio to IPFS..."}
                            {uploadPhase === 'pinning_metadata' && "Forging Metadata IPFS Index..."}
                            {uploadPhase === 'blockchain_sync' && "Ledger Synchronisation..."}
                            {uploadPhase === 'success' && "Transmission Broadcast Successful!"}
                          </h4>
                          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide">
                            {uploadPhase === 'validating' && "Verifying files and cryptographic splits..."}
                            {uploadPhase === 'pinning_audio' && "Slicing stems into IPFS block matrices..."}
                            {uploadPhase === 'pinning_metadata' && "Publishing metadata schema to distributed web..."}
                            {uploadPhase === 'blockchain_sync' && "Registering immutable metadata on the TON ledger..."}
                            {uploadPhase === 'success' && "NFT catalog and streaming database successfully updated."}
                          </p>
                        </div>

                        {/* Overall Progress Bar */}
                        <div className="w-full max-w-md space-y-2 mb-6">
                          <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest text-zinc-500">
                            <span>Protocol Uplink Progress</span>
                            <span className="text-cyan-400 font-mono">{uploadProgress}%</span>
                          </div>
                          <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className="bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 h-full transition-all duration-150 ease-out rounded-full" 
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>

                        {/* Stage-by-Stage Tracker */}
                        <div className="w-full max-w-md space-y-3 pt-2">
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <div className="flex items-center gap-2.5">
                              {uploadProgress >= 20 ? (
                                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : uploadPhase === 'validating' ? (
                                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-white/5 shrink-0" />
                              )}
                              <span className={uploadProgress >= 20 ? "text-zinc-500" : uploadPhase === 'validating' ? "text-white" : "text-zinc-600"}>
                                1. Cryptographic Validation
                              </span>
                            </div>
                            <span className="font-mono text-[9px] text-zinc-500">
                              {uploadProgress >= 20 ? "VERIFIED" : uploadPhase === 'validating' ? "CHECKING" : "PENDING"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <div className="flex items-center gap-2.5">
                              {uploadProgress >= 60 ? (
                                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : uploadPhase === 'pinning_audio' ? (
                                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-white/5 shrink-0" />
                              )}
                              <span className={uploadProgress >= 60 ? "text-zinc-500" : uploadPhase === 'pinning_audio' ? "text-white" : "text-zinc-600"}>
                                2. IPFS High-Fidelity Audio Pinning
                              </span>
                            </div>
                            <span className="font-mono text-[9px] text-zinc-500">
                              {uploadProgress >= 60 ? "PINNED" : uploadPhase === 'pinning_audio' ? "UPLOADING" : "PENDING"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <div className="flex items-center gap-2.5">
                              {uploadProgress >= 85 ? (
                                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : uploadPhase === 'pinning_metadata' ? (
                                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-white/5 shrink-0" />
                              )}
                              <span className={uploadProgress >= 85 ? "text-zinc-500" : uploadPhase === 'pinning_metadata' ? "text-white" : "text-zinc-600"}>
                                3. IPFS Metadata Forge & Pins
                              </span>
                            </div>
                            <span className="font-mono text-[9px] text-zinc-500">
                              {uploadProgress >= 85 ? "FORGED" : uploadPhase === 'pinning_metadata' ? "PINNING" : "PENDING"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                            <div className="flex items-center gap-2.5">
                              {uploadProgress >= 100 ? (
                                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : uploadPhase === 'blockchain_sync' ? (
                                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-white/5 shrink-0" />
                              )}
                              <span className={uploadProgress >= 100 ? "text-zinc-500" : uploadPhase === 'blockchain_sync' ? "text-white" : "text-zinc-600"}>
                                4. TON Blockchain Synchronization
                              </span>
                            </div>
                            <span className="font-mono text-[9px] text-zinc-500">
                              {uploadProgress >= 100 ? "SYNCED" : uploadPhase === 'blockchain_sync' ? "SYNCING" : "PENDING"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSimulatedUpload} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Left Side: Metadata Input */}
                      <div className="space-y-4">
                        <div>
                          <div className="flex justify-between items-center mb-1.5">
                            <label className="text-xs font-medium text-slate-300">Track Title</label>
                            {uploadErrors.title ? (
                              <span className="text-rose-400 font-medium text-[11px] flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> {uploadErrors.title}
                              </span>
                            ) : uploadTitle.trim().length >= 3 ? (
                              <span className="text-emerald-400 font-medium text-[11px] flex items-center gap-1">
                                <Check className="w-3 h-3" /> Looks good
                              </span>
                            ) : null}
                          </div>
                          <input
                            type="text"
                            placeholder="e.g. Neon Horizon"
                            value={uploadTitle}
                            onChange={(e) => {
                              setUploadTitle(e.target.value);
                              setIsUploadFormTouched(prev => ({ ...prev, title: true }));
                            }}
                            onBlur={() => setIsUploadFormTouched(prev => ({ ...prev, title: true }))}
                            className={`w-full text-xs font-medium p-3.5 rounded-xl bg-[#182032] border-0 transition-all text-white placeholder-slate-500 outline-none focus-visible:ring-2 ${
                              uploadErrors.title
                                ? 'focus-visible:ring-rose-500/60'
                                : 'focus-visible:ring-[#0088CC]/60'
                            }`}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between items-center mb-1.5">
                            <label className="text-xs font-medium text-slate-300">Genre</label>
                            {uploadErrors.genre ? (
                              <span className="text-rose-400 font-medium text-[11px] flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> {uploadErrors.genre}
                              </span>
                            ) : null}
                          </div>
                          <select
                            value={uploadGenre}
                            onChange={(e) => {
                              setUploadGenre(e.target.value);
                              setIsUploadFormTouched(prev => ({ ...prev, genre: true }));
                            }}
                            onBlur={() => setIsUploadFormTouched(prev => ({ ...prev, genre: true }))}
                            className="w-full text-xs font-medium p-3.5 rounded-xl bg-[#182032] border-0 transition-all text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0088CC]/60"
                          >
                            {['Electronic', 'Synthwave', 'Ambient', 'Cyber-Rock', 'Lo-fi', 'Techno', 'House', 'Pop', 'Hip-hop'].map((g) => (
                              <option key={g} value={g} className="bg-[#121824]">{g}</option>
                            ))}
                          </select>
                        </div>

                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={isUploading}
                            className="w-full min-h-[44px] py-3 bg-[#0088CC] hover:bg-[#0077B3] text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer border-0 outline-none disabled:opacity-50"
                          >
                            <Plus className="w-4 h-4" /> Publish Track
                          </button>
                        </div>
                      </div>

                      {/* Right Side: Media Drag and Drop Zones */}
                      <div className="space-y-4">
                        {/* Audio File Drop Zone */}
                        <div>
                          <div className="flex justify-between items-center mb-1.5">
                            <label className="text-xs font-medium text-slate-300">Audio File</label>
                            {uploadErrors.audio ? (
                              <span className="text-rose-400 font-medium text-[11px] flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> {uploadErrors.audio}
                              </span>
                            ) : uploadAudioFile ? (
                              <span className="text-emerald-400 font-medium text-[11px] flex items-center gap-1">
                                <Check className="w-3 h-3" /> Ready
                              </span>
                            ) : null}
                          </div>
                          
                          <div 
                            onDragEnter={handleAudioDrag}
                            onDragOver={handleAudioDrag}
                            onDragLeave={handleAudioDrag}
                            onDrop={handleAudioDrop}
                            onClick={() => audioFileRef.current?.click()}
                            className={`flex flex-col justify-center items-center text-center p-5 rounded-2xl transition-colors cursor-pointer relative group min-h-[104px] ${
                              isAudioDragging 
                                ? 'bg-[#0088CC]/20' 
                                : uploadAudioFile 
                                  ? 'bg-emerald-500/10' 
                                  : uploadErrors.audio 
                                    ? 'bg-rose-500/10 hover:bg-rose-500/15' 
                                    : 'bg-[#182032] hover:bg-[#1E293B]'
                            }`}
                          >
                            <input 
                              type="file" 
                              ref={audioFileRef}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleAudioFileSelect(file);
                              }}
                              accept=".mp3,.wav,.flac,.ogg,.m4a,.aac"
                              className="hidden" 
                            />
                            {uploadAudioFile ? (
                              <div className="flex items-center gap-3 w-full text-left">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                                  <Music className="w-5 h-5 text-emerald-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-white truncate">{uploadAudioFile.name}</p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                                    {(uploadAudioFile.size / (1024 * 1024)).toFixed(2)} MB · {uploadAudioFile.name.split('.').pop()?.toUpperCase()}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <>
                                <Upload className={`w-5 h-5 mb-1.5 transition-colors ${
                                  uploadErrors.audio ? 'text-rose-400' : 'text-slate-400 group-hover:text-[#38BDF8]'
                                }`} />
                                <p className="text-xs font-semibold text-slate-200">
                                  Drop audio file or browse
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  WAV, FLAC, or MP3 (max 50 MB)
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Cover Image Drop Zone */}
                        <div>
                          <div className="flex justify-between items-center mb-1.5">
                            <label className="text-xs font-medium text-slate-300">Cover Artwork</label>
                            {uploadErrors.cover ? (
                              <span className="text-rose-400 font-medium text-[11px] flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> {uploadErrors.cover}
                              </span>
                            ) : uploadCoverFile ? (
                              <span className="text-emerald-400 font-medium text-[11px] flex items-center gap-1">
                                <Check className="w-3 h-3" /> Loaded
                              </span>
                            ) : null}
                          </div>
                          
                          <div 
                            onDragEnter={handleCoverDrag}
                            onDragOver={handleCoverDrag}
                            onDragLeave={handleCoverDrag}
                            onDrop={handleCoverDrop}
                            onClick={() => coverFileRef.current?.click()}
                            className={`flex flex-col justify-center items-center text-center p-5 rounded-2xl transition-colors cursor-pointer relative group min-h-[104px] ${
                              isCoverDragging 
                                ? 'bg-[#0088CC]/20' 
                                : uploadCoverFile 
                                  ? 'bg-emerald-500/10' 
                                  : uploadErrors.cover 
                                    ? 'bg-rose-500/10 hover:bg-rose-500/15' 
                                    : 'bg-[#182032] hover:bg-[#1E293B]'
                            }`}
                          >
                            <input 
                              type="file" 
                              ref={coverFileRef}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleCoverFileSelect(file);
                              }}
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="hidden" 
                            />
                            {uploadCoverFile ? (
                              <div className="flex items-center gap-3 w-full text-left">
                                {uploadCoverPreview && (
                                  <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 relative">
                                    <img src={uploadCoverPreview} className="w-full h-full object-cover" alt="Preview" referrerPolicy="no-referrer" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-white truncate">{uploadCoverFile.name}</p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                                    {(uploadCoverFile.size / (1024 * 1024)).toFixed(2)} MB · {uploadCoverFile.name.split('.').pop()?.toUpperCase()}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <>
                                <ImageIcon className={`w-5 h-5 mb-1.5 transition-colors ${
                                  uploadErrors.cover ? 'text-rose-400' : 'text-slate-400 group-hover:text-[#38BDF8]'
                                }`} />
                                <p className="text-xs font-semibold text-slate-200">
                                  Drop cover image or browse
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  JPEG, PNG, or WebP (max 10 MB)
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </form>
                  )}
                </div>

                {/* Albums section */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-sm font-bold text-white">Albums & EPs</h2>
                    <span className="text-xs font-mono tabular-nums text-slate-400">{albums.length} total</span>
                  </div>
                  {albums.length > 0 ? (
                    <Carousel
                      opts={{ align: "start", loop: true }}
                      plugins={[Autoplay({ delay: 3000 })]}
                      className="w-full bg-[#121824] p-4 rounded-2xl"
                    >
                      <CarouselContent>
                        {albums.map((album, index) => (
                          <CarouselItem key={album.id} className="basis-4/5 md:basis-1/3 lg:basis-1/4">
                            <AlbumCard key={album.id} album={album} index={index} />
                          </CarouselItem>
                        ))}
                      </CarouselContent>
                    </Carousel>
                  ) : (
                    <div className="py-10 text-center bg-[#121824] rounded-2xl space-y-2">
                      <Disc className="w-7 h-7 text-slate-500 mx-auto" />
                      <p className="text-xs font-medium text-slate-400">No albums or EPs released yet</p>
                    </div>
                  )}
                </section>

                {/* Published Tracks List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-sm font-bold text-white">
                      Published Tracks <span className="text-slate-400 font-mono tabular-nums font-normal">({tracks.length})</span>
                    </h3>
                    {tracks.length > 0 && (
                      <button 
                        type="button"
                        onClick={() => {
                          if (selectedTrackIds.length === tracks.length) {
                            setSelectedTrackIds([]);
                          } else {
                            setSelectedTrackIds(tracks.map(t => t.id));
                          }
                        }}
                        className="min-h-[36px] text-xs font-semibold text-[#38BDF8] hover:text-white cursor-pointer flex items-center gap-1.5 transition-colors border-0 bg-transparent"
                      >
                        {selectedTrackIds.length === tracks.length ? (
                          <>
                            <CheckSquare className="w-4 h-4" /> Deselect All ({selectedTrackIds.length})
                          </>
                        ) : (
                          <>
                            <Square className="w-4 h-4" /> Select All ({tracks.length})
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Bulk Actions Panel */}
                  <AnimatePresence>
                    {selectedTrackIds.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="p-4 bg-[#182032] rounded-2xl flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-[#38BDF8]" />
                          <span className="text-xs font-semibold text-white">
                            {selectedTrackIds.length} track(s) selected
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleBulkMint}
                            disabled={isBulkProcessing}
                            className="min-h-[36px] bg-purple-600 hover:bg-purple-500 transition-colors text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border-0 disabled:opacity-50"
                          >
                            <Wand2 className="w-3.5 h-3.5" /> Mint as NFT
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedTrackIds([])}
                            disabled={isBulkProcessing}
                            className="min-h-[36px] text-slate-400 hover:text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-white/[0.06] cursor-pointer border-0 bg-transparent"
                          >
                            Cancel
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {isBulkProcessing && (
                    <div className="p-4 bg-purple-900/30 text-purple-200 rounded-2xl flex items-center gap-3">
                      <RefreshCw className="w-4 h-4 animate-spin text-purple-400" />
                      <span className="text-xs font-semibold">
                        {bulkProcessingMsg || "Processing selected tracks..."}
                      </span>
                    </div>
                  )}

                  {isLoading ? (
                    <div className="py-12 text-center bg-[#121824] rounded-2xl">
                      <Loader2 className="w-6 h-6 text-[#38BDF8] animate-spin mx-auto mb-3" />
                      <p className="text-xs font-medium text-slate-400">Loading your tracks...</p>
                    </div>
                  ) : tracks.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2">
                      {tracks.map((track, idx) => (
                        <motion.div
                          key={track.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03 }}
                          className="bg-[#121824] hover:bg-[#182032] transition-colors p-3.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 cursor-pointer"
                          onClick={() => navigate(`/track/${track.id}`)}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Checkbox */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTrackIds(prev =>
                                  prev.includes(track.id)
                                    ? prev.filter(id => id !== track.id)
                                    : [...prev, track.id]
                                );
                              }}
                              aria-label={`Select ${track.title}`}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-[#38BDF8] transition-colors cursor-pointer shrink-0 border-0 bg-transparent"
                            >
                              {selectedTrackIds.includes(track.id) ? (
                                <CheckSquare className="w-4 h-4 text-[#38BDF8]" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>

                            <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 relative group bg-[#182032]">
                              <img src={track.coverUrl || getPlaceholderImage(track.title)} className="w-full h-full object-cover" alt={track.title} referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Play className="w-4 h-4 text-white" />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-white truncate">{track.title}</h4>
                              <p className="text-xs text-slate-400 truncate">
                                {track.genre || 'Single'} · {(track.playCount || 0).toLocaleString()} plays
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 pl-10 sm:pl-0">
                            <button
                              type="button"
                              id={`edit-metadata-btn-${track.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditMetadata(track);
                              }}
                              className="min-h-[36px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-[#38BDF8] cursor-pointer border-0 whitespace-nowrap"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openConfig(track);
                              }}
                              className="min-h-[36px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-slate-300 hover:text-white cursor-pointer border-0 whitespace-nowrap"
                            >
                              Gating
                            </button>
                            {!track.isNFT && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  mintNFT(track.id);
                                }}
                                className="min-h-[36px] px-3 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 text-xs font-semibold text-purple-300 cursor-pointer border-0 whitespace-nowrap"
                              >
                                Mint NFT
                              </button>
                            )}
                            <ChevronRight className="w-4 h-4 text-slate-500 hidden sm:block" />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center bg-[#121824] rounded-2xl space-y-3">
                      <Music className="w-8 h-8 text-slate-500 mx-auto" />
                      <p className="text-xs font-medium text-slate-400">No tracks published yet</p>
                    </div>
                  )}

                </div>

              </div>
            )}

            {/* ANALYTICS TAB */}
            {activeTab === "analytics" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">Performance Analytics</h3>
                  </div>

                  {/* Dark / Neon Theme Toggle */}
                  <div className="flex bg-[#121824] p-1 rounded-xl gap-1 w-fit">
                    {(['dark', 'neon'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setRechartsTheme(mode)}
                        aria-pressed={rechartsTheme === mode}
                        className={`min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer border-0 outline-none whitespace-nowrap ${
                          rechartsTheme === mode
                            ? 'bg-[#0088CC] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {mode === 'dark' ? 'Dark Mode' : 'Neon Mode'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 30-Day Daily Streams Recharts LineChart */}
                <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        Daily Streams (Last 30 Days)
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Daily playback volume across the last 30 days ({rechartsTheme === 'neon' ? 'Neon' : 'Dark'} theme)
                      </p>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="text-right">
                        <p className="text-[11px] font-medium text-slate-400">30D Total</p>
                        <p className="text-base font-bold text-white font-mono tabular-nums">
                          {total30dStreams.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-medium text-slate-400">Daily Avg</p>
                        <p className={`text-base font-bold font-mono tabular-nums ${rechartsTheme === 'neon' ? 'text-[#00F0FF]' : 'text-[#38BDF8]'}`}>
                          {avgDailyStreams.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={streamData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={rechartsTheme === 'neon' ? 'rgba(0,240,255,0.08)' : 'rgba(255,255,255,0.04)'} strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="date" 
                          stroke="none" 
                          tickLine={false} 
                          axisLine={false} 
                          tick={{ fill: '#94A3B8', fontSize: 10 }}
                          interval={3}
                        />
                        <YAxis 
                          stroke="none" 
                          tickLine={false} 
                          axisLine={false} 
                          tick={{ fill: '#94A3B8', fontSize: 10 }}
                          tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                        />
                        <RechartsTooltip content={<DailyStreamsLineTooltip />} />
                        <Line
                          type="monotone"
                          dataKey="streams"
                          name="Daily Streams"
                          stroke={rechartsTheme === 'neon' ? '#00F0FF' : '#229ED9'}
                          strokeWidth={rechartsTheme === 'neon' ? 3 : 2.5}
                          dot={false}
                          activeDot={{ r: 6, fill: rechartsTheme === 'neon' ? '#00F0FF' : '#229ED9', stroke: "#07111F", strokeWidth: 2 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="listeners"
                          name="Unique Listeners"
                          stroke={rechartsTheme === 'neon' ? '#FF007F' : '#9B7CFF'}
                          strokeWidth={2}
                          strokeDasharray="3 3"
                          dot={false}
                          activeDot={{ r: 5, fill: rechartsTheme === 'neon' ? '#FF007F' : '#9B7CFF', stroke: "#07111F", strokeWidth: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Sub-components Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FloorPriceChart data={[{ date: "May 24", price: 1.1 }, { date: "May 25", price: 1.4 }, { date: "May 26", price: 1.2 }, { date: "May 27", price: 1.8 }]} />
                  <NFTChart data={[{ date: "May 24", value: 140 }, { date: "May 25", value: 180 }, { date: "May 26", value: 210 }, { date: "May 27", value: 290 }]} />
                  <ArtistAnalyticsChart data={[{ subject: "Streams", A: 95 }, { subject: "NFT Sales", A: 75 }, { subject: "Social Buzz", A: 90 }, { subject: "Direct DMs", A: 85 }]} />
                </div>
              </div>
            )}

            {/* PORTFOLIO TAB */}
            {activeTab === "portfolio" && (
              <div className="space-y-4">
                <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-white">Portfolio Showcase</h3>
                    <button 
                      type="button"
                      onClick={() => navigate('/artist-portfolio')}
                      className="min-h-[38px] text-xs font-semibold text-[#38BDF8] hover:text-white flex items-center gap-1.5 px-3.5 py-2 bg-[#182032] hover:bg-[#1E293B] rounded-xl border-0 transition-colors cursor-pointer"
                    >
                      Open Full Screen <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <h4 className="text-xs font-semibold text-slate-400">Biography</h4>
                      <div className="p-5 bg-[#182032] rounded-2xl">
                        <p className="text-sm text-slate-200 leading-relaxed">
                          {userProfile?.bio || "No biography provided yet. Visit your profile settings to add your artist story."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-6">
                         <div className="flex flex-col">
                            <span className="text-[11px] font-medium text-slate-400">Location</span>
                            <span className="text-xs font-semibold text-white">{userProfile?.location || "Not set"}</span>
                         </div>
                         <div className="flex flex-col">
                            <span className="text-[11px] font-medium text-slate-400">Primary Genre</span>
                            <span className="text-xs font-semibold text-[#38BDF8]">{userProfile?.favoriteGenres?.[0] || "Electronic"}</span>
                         </div>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold text-slate-400">Featured NFTs</h4>
                        <span className="text-xs font-mono tabular-nums text-slate-400">{nfts.length} Total</span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {nfts.slice(0, 3).map((nft) => (
                          <div key={nft.id} className="aspect-square rounded-2xl overflow-hidden group relative bg-[#182032]">
                            <img src={nft.imageUrl || nft.coverUrl || getPlaceholderImage(nft.title)} className="w-full h-full object-cover" alt={nft.title} referrerPolicy="no-referrer" />
                          </div>
                        ))}
                        {nfts.length === 0 && (
                          <div className="col-span-3 py-10 text-center bg-[#182032] rounded-2xl flex flex-col items-center justify-center gap-2">
                            <Gem className="w-6 h-6 text-slate-500" />
                            <p className="text-xs font-medium text-slate-400">No NFTs minted yet</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col items-center gap-3">
                    <button 
                      type="button"
                      onClick={() => navigate('/artist-portfolio')}
                      className="min-h-[44px] px-7 py-3 bg-[#0088CC] hover:bg-[#0077B3] text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer border-0"
                    >
                      View Full Portfolio
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* COLLABS TAB */}
            {activeTab === "collabs" && (
              <CollabRequestsManager />
            )}

            {/* LIVE TOUR / EVENTS TAB */}
            {activeTab === "tours" && (
              <LiveTourManager />
            )}

            {/* NFT SALES TAB */}
            {activeTab === "nfts" && (
              <div className="space-y-6">
                {/* Real-time Minting Status Pipeline */}
                <MintingStatus />
                
                {/* Secondary sales ledger display */}
                <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-base font-bold text-white">NFT Sales Ledger</h3>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-xs font-medium text-amber-400">10% creator royalty</span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-slate-400">
                          <th className="py-3 px-2 font-semibold text-xs">Collectible</th>
                          <th className="py-3 px-2 font-semibold text-xs">Buyer</th>
                          <th className="py-3 px-2 font-semibold text-xs text-right">Volume</th>
                          <th className="py-3 px-2 font-semibold text-xs text-right">Royalty</th>
                          <th className="py-3 px-2 font-semibold text-xs text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {nftSales.length > 0 ? (
                          nftSales.map((sale) => (
                            <tr key={sale.id} className="hover:bg-white/[0.03] transition-colors">
                              <td className="py-3.5 px-2 font-semibold text-white truncate">{sale.item || sale.title || "NFT Edition"}</td>
                              <td className="py-3.5 px-2 font-mono text-slate-400 text-[11px]">{sale.buyer || sale.buyerAddress || "Collector"}</td>
                              <td className="py-3.5 px-2 font-mono tabular-nums text-slate-300 text-right">{sale.price ? `${sale.price} GRAM` : "0 GRAM"}</td>
                              <td className="py-3.5 px-2 font-mono tabular-nums text-emerald-400 font-semibold text-right">
                                {sale.royalty || `${((Number(sale.price) || 0) * 0.1).toFixed(1)} GRAM`}
                              </td>
                              <td className="py-3.5 px-2 text-slate-400 text-right">{sale.time || "Recent"}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                              No NFT sales recorded yet. Marketplace sales and royalty splits will appear here.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Collection Grid */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-white px-1">Digital Collection</h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {nfts.length > 0 ? (
                      nfts.map((nft, idx) => (
                        <motion.div
                          key={nft.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03 }}
                          className="bg-[#121824] hover:bg-[#182032] rounded-2xl p-3 group transition-colors cursor-pointer relative"
                          onClick={() => {
                            setSelectedNFTForManage(nft);
                            setIsManageModalOpen(true);
                          }}
                        >
                          <div className="aspect-square rounded-xl overflow-hidden mb-2.5 relative bg-[#182032]">
                            <img src={nft.imageUrl || getPlaceholderImage(`nft-${nft.id}`)} className="w-full h-full object-cover" alt={nft.title} referrerPolicy="no-referrer" />
                          </div>
                          <h4 className="text-xs font-semibold text-white truncate">{nft.title}</h4>
                          <p className="text-[11px] font-mono tabular-nums text-[#38BDF8] truncate mt-0.5">
                            {nft.price} GRAM · {nft.edition}
                          </p>
                        </motion.div>
                      ))
                    ) : (
                      <div className="col-span-full py-12 text-center bg-[#121824] rounded-2xl space-y-2">
                        <Gem className="w-7 h-7 text-slate-500 mx-auto" />
                        <p className="text-xs font-medium text-slate-400">No NFTs minted yet</p>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* FAN CONNECT (DMs & EXCLUSIVE DROPS) TAB */}
            {activeTab === "fanconnect" && (
              <div className="space-y-6">
                
                {/* Side-by-Side Live DMs and Chat Panel */}
                <div className="grid grid-cols-1 md:grid-cols-3 bg-[#121824] rounded-2xl overflow-hidden min-h-[460px]">
                  
                  {/* Left Fan/Collector list */}
                  <div className="md:col-span-1 bg-[#0F1522] p-4 space-y-3">
                    <h3 className="text-xs font-semibold text-slate-400">
                      Active Collectors ({conversations.length})
                    </h3>
                    
                    <div className="space-y-1.5">
                      {conversations.length > 0 ? (
                        conversations.map((convo) => (
                          <div
                            key={convo.id}
                            onClick={() => setActiveConvoId(convo.id)}
                            className={`p-3 rounded-xl flex items-center gap-3 cursor-pointer transition-colors ${
                              activeConvoId === convo.id 
                                ? "bg-[#1D273B]" 
                                : "hover:bg-white/[0.04]"
                            }`}
                          >
                            <div className="relative w-9 h-9 rounded-xl overflow-hidden shrink-0">
                              <img src={convo.avatar} className="w-full h-full object-cover" alt={convo.name} referrerPolicy="no-referrer" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white truncate">{convo.name}</span>
                                <span className="text-[10px] font-medium text-[#38BDF8] shrink-0">{convo.badge}</span>
                              </div>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">@{convo.handle}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-10 px-3 text-center text-slate-400 text-xs space-y-2">
                          <Users className="w-6 h-6 text-slate-500 mx-auto" />
                          <p className="font-semibold text-slate-300">No active fan chats</p>
                          <p className="text-[11px] text-slate-400">When fans and collectors message you, their chats will appear here.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right DM Conversation View */}
                  <div className="md:col-span-2 flex flex-col h-[460px]">
                    {activeConvo ? (
                      <>
                        {/* Conversation Header */}
                        <div className="p-4 bg-[#182032]/60 flex items-center gap-3">
                          <img src={activeConvo.avatar} className="w-8 h-8 rounded-xl object-cover" alt={activeConvo.name} referrerPolicy="no-referrer" />
                          <div>
                            <span className="text-xs font-bold text-white">{activeConvo.name}</span>
                            <span className="text-[11px] text-[#38BDF8] block">@{activeConvo.handle}</span>
                          </div>
                        </div>

                        {/* Conversational Bubbles Body */}
                        <div className="flex-1 p-4 overflow-y-auto space-y-3 flex flex-col">
                          {activeConvo.messages.map((message, i) => {
                            const isArtistMsg = message.sender === "artist";
                            return (
                              <div
                                key={i}
                                className={`max-w-[80%] p-3 rounded-2xl text-xs flex flex-col ${
                                  isArtistMsg 
                                    ? "bg-[#0088CC] text-white font-medium rounded-tr-sm self-end ml-auto" 
                                    : "bg-[#182032] text-slate-100 rounded-tl-sm self-start mr-auto"
                                }`}
                              >
                                <p>{message.text}</p>
                                <span className={`text-[10px] font-mono mt-1 text-right ${
                                  isArtistMsg ? "text-sky-100/80" : "text-slate-400"
                                }`}>
                                  {message.time}
                                </span>
                              </div>
                            );
                          })}

                          {isTyping && (
                            <div className="bg-[#182032] p-3 rounded-2xl rounded-tl-sm self-start mr-auto text-xs text-slate-400">
                              Typing...
                            </div>
                          )}
                        </div>

                        {/* Message Input text */}
                        <div className="p-4 bg-[#0F1522] flex gap-2">
                          <input
                            type="text"
                            placeholder={`Reply to ${activeConvo.name}...`}
                            value={newMessageText}
                            onChange={(e) => setNewMessageText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSendMessage();
                            }}
                            className="flex-1 text-xs p-3 rounded-xl bg-[#182032] border-0 focus-visible:ring-2 focus-visible:ring-[#0088CC]/60 text-white placeholder-slate-500 outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSendMessage}
                            aria-label="Send message"
                            className="min-w-[44px] min-h-[44px] p-3 bg-[#0088CC] hover:bg-[#0077B3] transition-colors text-white rounded-xl cursor-pointer border-0 flex items-center justify-center"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-2">
                        <MessageSquare className="w-8 h-8 text-slate-500" />
                        <p className="text-xs font-medium text-slate-400">Select a conversation to reply</p>
                      </div>
                    )}
                  </div>

                </div>

                {/* Gated Exclusive Content Drops Form */}
                <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl space-y-5">
                  <div className="space-y-0.5">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Lock className="w-4 h-4 text-purple-400" /> Create Exclusive Drop
                    </h3>
                    <p className="text-xs text-slate-400">
                      Share stems, alternate mixes, or backstage perks with eligible fans.
                    </p>
                  </div>

                  <form onSubmit={handlePostDrop} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">Drop Title</label>
                      <input
                        type="text"
                        placeholder="e.g. Vintage Synth Stems"
                        value={newDropTitle}
                        onChange={(e) => setNewDropTitle(e.target.value)}
                        className="w-full text-xs font-medium p-3 bg-[#182032] border-0 rounded-xl focus-visible:ring-2 focus-visible:ring-purple-500/60 text-white placeholder-slate-500 outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">Description</label>
                      <input
                        type="text"
                        placeholder="Tell fans how to unlock..."
                        value={newDropDesc}
                        onChange={(e) => setNewDropDesc(e.target.value)}
                        className="w-full text-xs font-medium p-3 bg-[#182032] border-0 rounded-xl focus-visible:ring-2 focus-visible:ring-purple-500/60 text-white placeholder-slate-500 outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">Audience</label>
                        <select
                          value={newDropGating}
                          onChange={(e) => setNewDropGating(e.target.value)}
                          className="w-full text-xs p-3 bg-[#182032] border-0 rounded-xl text-white outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60"
                        >
                          <option value="NFT Holders Only" className="bg-[#121824]">NFT Holders</option>
                          <option value="VIP Fan Club Only" className="bg-[#121824]">VIP Club Only</option>
                          <option value="Active Node Stakers" className="bg-[#121824]">Stakers</option>
                          <option value="Public Whitelist" className="bg-[#121824]">Public</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          className="w-full min-h-[42px] py-2.5 bg-purple-600 hover:bg-purple-500 font-semibold text-xs text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border-0 transition-colors"
                        >
                          <Rocket className="w-3.5 h-3.5" /> Publish Drop
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Active Exclusive Drops List */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-semibold text-slate-400">Active Exclusive Drops</h4>
                    {exclusiveDrops.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {exclusiveDrops.map((drop) => (
                          <div key={drop.id} className="bg-[#182032] p-4 rounded-2xl space-y-2">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">{drop.title}</span>
                              <span className="text-[11px] font-medium text-purple-300 shrink-0">
                                {drop.gating}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">{drop.description}</p>
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 pt-1">
                              <span>{drop.type}</span>
                              <span>{drop.downloads} Downloads</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-slate-400 text-xs bg-[#182032] rounded-2xl">
                        No exclusive drops created yet. Share audio stems, alternate mixes, or backstage perks above.
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}

            {activeTab === "loyalty" && (
              <div className="space-y-6">
                <div className="p-5 sm:p-6 rounded-2xl bg-[#121824] space-y-4">
                  <h3 className="text-base font-bold text-white">Loyalty Overview</h3>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#182032] p-4 rounded-2xl space-y-1">
                      <p className="text-xs font-medium text-slate-400">Published Tracks</p>
                      <span className="text-lg font-bold font-mono tabular-nums text-white">{tracks.length}</span>
                    </div>
                    <div className="bg-[#182032] p-4 rounded-2xl space-y-1">
                      <p className="text-xs font-medium text-slate-400">30-Day Streams</p>
                      <span className="text-lg font-bold font-mono tabular-nums text-[#38BDF8]">{total30dStreams.toLocaleString()}</span>
                    </div>
                    <div className="bg-[#182032] p-4 rounded-2xl space-y-1">
                      <p className="text-xs font-medium text-slate-400">Minted NFTs</p>
                      <span className="text-lg font-bold font-mono tabular-nums text-[#A78BFA]">{nfts.length}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {/* Collector Tier Indicator */}
                  <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl">
                    <CollectorTier user={userProfile} isOwnProfile={true} />
                  </div>

                  {/* Badge System */}
                  <div className="bg-[#121824] p-5 sm:p-6 rounded-2xl">
                    <BadgeSystem user={userProfile} isOwnProfile={true} />
                  </div>
                </div>

              </div>
            )}

            {activeTab === "royalties" && (
              <div className="space-y-6">
                <RoyaltyDashboard 
                  artist={artistDataForRoyalty} 
                  onConfigure={() => setIsRoyaltyModalOpen(true)}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

      </div>

      {/* Keep the Original Model handlers completely functional */}
      {selectedTrackForConfig && (
        <TrackMonetizationModal 
          track={selectedTrackForConfig}
          isOpen={isConfigModalOpen}
          onClose={() => setIsConfigModalOpen(false)}
          onUpdate={fetchStaticData}
        />
      )}

      {selectedTrackForMetadata && (
        <EditMetadataModal 
          track={selectedTrackForMetadata}
          isOpen={isEditMetadataOpen}
          onClose={() => setIsEditMetadataOpen(false)}
          onUpdate={fetchStaticData}
        />
      )}
      
      {selectedNFTForManage && (
        <ManageNFTModal
          nft={selectedNFTForManage}
          isOpen={isManageModalOpen}
          onClose={() => {
            setIsManageModalOpen(false);
            fetchStaticData();
          }}
        />
      )}

      <SponsorshipSubmissionModal 
        isOpen={isSponsorshipModalOpen}
        onClose={() => setIsSponsorshipModalOpen(false)}
      />

      {isRoyaltyModalOpen && (
        <RoyaltyConfigModal
          isOpen={isRoyaltyModalOpen}
          onClose={() => setIsRoyaltyModalOpen(false)}
          artist={artistDataForRoyalty}
        />
      )}

      <MintTrackNFTModal
        isOpen={isMintTrackModalOpen}
        onClose={() => {
          setIsMintTrackModalOpen(false);
          setTrackToMint(null);
        }}
        preselectedTrack={trackToMint}
        artistTracks={tracks}
        onSuccess={() => {
          fetchStaticData();
        }}
      />

    </div>
  );
}
