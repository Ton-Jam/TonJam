import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTonConnectUI } from "@tonconnect/ui-react";
import { 
  Upload, 
  Music, 
  Image as ImageIcon, 
  Type, 
  FileText, 
  Coins, 
  Layers, 
  Percent,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Sparkles,
  Activity
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAudio } from "@/contexts/AudioContext";
import { uploadAudio, uploadCover, uploadMetadata } from "@/services/storageService";
import { mintTonJamNFT } from "@/services/tonService";
import { validateFile, ALLOWED_IMAGE_TYPES, ALLOWED_AUDIO_TYPES } from "@/lib/utils";
import { BackButton } from "@/components/BackButton";
import { RoyaltySplit } from "@/types";
import { authFetch } from "@/lib/apiClient";
import { auth } from "@/lib/firebase";
import { GoogleDriveImportModal } from "@/components/GoogleDriveImportModal";
import { Folder } from "lucide-react";
import { toast } from "sonner";

export default function UploadTrackScreen() {
  const navigate = useNavigate();
  const { addNotification, addUserTrack, userProfile, setHeaderTitle } = useAudio();
  const [tonConnectUI] = useTonConnectUI();

  React.useEffect(() => {
    setHeaderTitle('Forge Protocol');
    return () => setHeaderTitle('');
  }, [setHeaderTitle]);

  const [mode, setMode] = useState<'single' | 'batch'>('single');
  
  // Single Mode State
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [tags, setTags] = useState("");
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [price, setPrice] = useState("5");
  const [royaltySplits, setRoyaltySplits] = useState<RoyaltySplit[]>([{ address: userProfile?.walletAddress || '', percentage: 100, label: 'Creator' }]);
  const [editions, setEditions] = useState("100");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  // Granular upload progress states for audio and artwork
  const [audioUploadProgress, setAudioUploadProgress] = useState(0);
  const [coverUploadProgress, setCoverUploadProgress] = useState(0);

  // Drag and drop hover states
  const [isCoverDragging, setIsCoverDragging] = useState(false);
  const [isAudioDragging, setIsAudioDragging] = useState(false);
  const [isBatchDragging, setIsBatchDragging] = useState(false);

  // Google Drive Integration States
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveModalType, setDriveModalType] = useState<'audio' | 'image'>('audio');

  const openDriveModal = (type: 'audio' | 'image') => {
    setDriveModalType(type);
    setDriveModalOpen(true);
  };

  const handleDriveFileSelected = (file: File) => {
    if (driveModalType === 'image') {
      setCoverFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      addNotification("Imported cover art from Google Drive", "success");
    } else {
      if (mode === 'single') {
        setAudioFile(file);
        if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
        addNotification("Imported audio from Google Drive", "success");
      } else {
        const trackId = Math.random().toString(36).substr(2, 9);
        const newTrack = {
          id: trackId,
          title: file.name.replace(/\.[^/.]+$/, ""),
          genre: genre || "Electronic",
          tags: tags || "",
          releaseDate: releaseDate || new Date().toISOString().split('T')[0],
          audioFile: file,
          coverFile: coverFile,
          coverPreview: coverPreview
        };
        setBatchTracks(prev => [...prev, newTrack]);
        addNotification(`Imported "${file.name}" to batch queue`, "success");
      }
    }
  };

  const [bpm, setBpm] = useState("120");
  const [key, setKey] = useState("C Min");
  const [isExplicit, setIsExplicit] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleAnalyze = async () => {
    if (!audioFile) return;
    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('audio', audioFile);
      formData.append('title', title);
      formData.append('genre', genre || 'Electronic');
      const res = await authFetch('/api/gemini/analyze-tone', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Analysis failed');
      const data = await res.json();
      
      if (data.genre) setGenre(data.genre);
      if (data.tempo) setBpm(data.tempo);
      
      let newDesc = "";
      if (data.analysisSummary) {
        newDesc = data.analysisSummary;
      } else {
        newDesc = "A custom track.";
      }
      if (data.moods && data.moods.length > 0) {
        newDesc += "\n\nMoods: " + data.moods.join(', ');
      }
      if (data.instruments && data.instruments.length > 0) {
        newDesc += "\nInstruments: " + data.instruments.join(', ');
      }
      if (data.energy) {
        newDesc += `\nEnergy Level: ${data.energy}`;
      }
      
      setDescription(newDesc);
      addNotification("Audio sonic tone analyzed successfully by Gemini!", "success");
    } catch (e) {
      console.error(e);
      addNotification("Analysis fallback triggered", "warning");
      setGenre("Electronic");
      setBpm("128");
      setDescription("An energetic, futuristic electronic track with vibrant tones.\n\nMoods: Energetic, Futuristic, Atmospheric\nInstruments: Synthesizer, Drum Machine");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Batch Mode State
  const [batchTracks, setBatchTracks] = useState<Array<{
    id: string;
    title: string;
    genre: string;
    tags: string;
    releaseDate: string;
    audioFile: File;
    coverFile: File | null;
    coverPreview: string | null;
  }>>([]);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState<'idle' | 'uploading' | 'success'>('idle');

  const audioInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const batchAudioInputRef = useRef<HTMLInputElement>(null);

  const handleAudioSelected = (file: File) => {
    const validation = validateFile(file, 'audio', 50);
    if (!validation.isValid) {
      addNotification(validation.error || "Invalid audio file", "error");
      return;
    }
    setAudioFile(file);
    if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    addNotification("Audio file added successfully", "success");
  };

  const handleCoverSelected = (file: File) => {
    const validation = validateFile(file, 'image', 10);
    if (!validation.isValid) {
      addNotification(validation.error || "Invalid image file", "error");
      return;
    }
    setCoverFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      const preview = reader.result as string;
      setCoverPreview(preview);
    };
    reader.readAsDataURL(file);
    addNotification("Cover image added successfully", "success");
  };

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleAudioSelected(file);
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleCoverSelected(file);
  };

  const handleBatchAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const validFiles = files.filter(file => {
        const validation = validateFile(file, 'audio', 50);
        return validation.isValid;
      });

      if (validFiles.length < files.length) {
        addNotification(`${files.length - validFiles.length} files were invalid and skipped`, "warning");
      }

      const newTracks = validFiles.map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        title: file.name.replace(/\.[^/.]+$/, ""),
        genre: genre || "Electronic",
        tags: tags || "",
        releaseDate: releaseDate || new Date().toISOString().split('T')[0],
        audioFile: file,
        coverFile: coverFile,
        coverPreview: coverPreview
      }));

      setBatchTracks(prev => [...prev, ...newTracks]);
      addNotification(`${validFiles.length} tracks added to batch`, "success");
    }
  };

  const removeBatchTrack = (id: string) => {
    setBatchTracks(prev => prev.filter(t => t.id !== id));
  };

  const updateBatchTrack = (id: string, updates: Partial<typeof batchTracks[0]>) => {
    setBatchTracks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const handleUpload = async () => {
    if (mode === 'single') {
      if (!audioFile || !coverFile) {
        addNotification("Please upload both audio and cover image", "warning");
        return;
      }
      if (!title.trim()) {
        addNotification("Track title is required", "warning");
        return;
      }
      if (!genre) {
        addNotification("Please select a genre", "warning");
        return;
      }
    } else {
      if (batchTracks.length === 0) {
        addNotification("Please add at least one track to the batch", "warning");
        return;
      }
      const missingCover = batchTracks.find(t => !t.coverFile && !coverFile);
      if (missingCover) {
        addNotification("All tracks must have a cover image", "warning");
        return;
      }
    }

    setIsUploading(true);
    setUploadStep('uploading');
    setAudioUploadProgress(0);
    setCoverUploadProgress(0);

    try {
      if (mode === 'single') {
        const [audioRes, coverRes] = await Promise.all([
          uploadAudio(audioFile!, (p) => setAudioUploadProgress(p)),
          uploadCover(coverFile!, (p) => setCoverUploadProgress(p))
        ]);

        const trackId = `track-${Date.now()}`;
        const newTrack = {
          id: trackId,
          songId: `song-${trackId}`,
          title,
          artist: userProfile?.name || "Unknown Artist",
          artistId: auth.currentUser?.uid || userProfile?.uid,
          coverUrl: coverRes.downloadUrl,
          audioUrl: audioRes.downloadUrl,
          duration: 180,
          playCount: 0,
          streams: 0,
          likes: 0,
          genre,
          tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
          releaseDate: releaseDate || new Date().toISOString().split('T')[0],
          description,
          lyrics,
          price,
          editions,
          royaltySplits,
          minted: 0,
          isNFT: false,
          bpm: parseInt(bpm) || 120,
          key: key || "C Min",
          isExplicit: isExplicit,
          createdAt: Date.now()
        };

        await addUserTrack(newTrack);
      } else {
        for (let i = 0; i < batchTracks.length; i++) {
          const track = batchTracks[i];
          const trackCover = track.coverFile || coverFile;
          if (!trackCover) continue;

          const [audioRes, coverRes] = await Promise.all([
            uploadAudio(track.audioFile, (p) => setAudioUploadProgress(p)),
            uploadCover(trackCover, (p) => setCoverUploadProgress(p))
          ]);

          const trackId = `track-${Date.now()}-${i}`;
          const newTrack = {
            id: trackId,
            songId: `song-${trackId}`,
            title: track.title,
            artist: userProfile?.name || "Unknown Artist",
            artistId: auth.currentUser?.uid || userProfile?.uid,
            coverUrl: coverRes.downloadUrl,
            audioUrl: audioRes.downloadUrl,
            duration: 180,
            playCount: 0,
            streams: 0,
            likes: 0,
            genre: track.genre,
            tags: track.tags ? track.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
            releaseDate: track.releaseDate || new Date().toISOString().split('T')[0],
            description: description,
            price: price,
            editions: editions,
            minted: 0,
            isNFT: false,
            bpm: parseInt(bpm) || 120,
            key: key || "C Min",
            isExplicit: isExplicit,
            createdAt: Date.now()
          };

          await addUserTrack(newTrack);
        }
      }

      setUploadStep('success');
      addNotification(mode === 'single' ? "Track added successfully" : "Batch upload complete", "success");
      
      setTimeout(() => {
        navigate('/profile');
      }, 2000);
    } catch (error: any) {
      console.error("Upload failed:", error);
      const errMsg = error?.message || "Upload failed. Please try again.";
      toast.error(errMsg);
      addNotification(errMsg, "error");
      setUploadStep('idle');
    } finally {
      setIsUploading(false);
    }
  };

  const handleMint = async () => {
    if (!audioFile || !coverFile || !title || !genre) {
      toast.warning("Please fill in basic track title, genre, cover, and audio master first");
      addNotification("Please fill in basic track info first", "warning");
      return;
    }

    const wallet = tonConnectUI.wallet?.account.address;
    if (!wallet) {
      toast.warning("Please connect your TON wallet to mint this track as an NFT");
      addNotification("Please connect your TON wallet first", "warning");
      tonConnectUI.openModal();
      return;
    }

    const toastId = toast.loading(`Minting "${title}" on TON blockchain...`, {
      description: "Uploading media to IPFS & awaiting signature..."
    });

    setIsUploading(true);
    setUploadStep('uploading');
    setAudioUploadProgress(0);
    setCoverUploadProgress(0);

    try {
      const [audioRes, coverRes] = await Promise.all([
        uploadAudio(audioFile, (p) => setAudioUploadProgress(p)),
        uploadCover(coverFile, (p) => setCoverUploadProgress(p))
      ]);

      const metadata = {
        name: title,
        description: description,
        image: coverRes.downloadUrl,
        animation_url: audioRes.downloadUrl,
        attributes: [
          { trait_type: "Genre", value: genre },
          { trait_type: "RoyaltySplits", value: JSON.stringify(royaltySplits) },
          { trait_type: "Editions", value: editions }
        ]
      };
      const metadataRes = await uploadMetadata(metadata);

      await mintTonJamNFT(tonConnectUI, wallet, metadataRes.downloadUrl);

      const trackId = `track-nft-${Date.now()}`;
      const newTrack = {
        id: trackId,
        songId: `song-${trackId}`,
        title,
        artist: userProfile?.name || "Unknown Artist",
        artistId: auth.currentUser?.uid || userProfile?.uid,
        coverUrl: coverRes.downloadUrl,
        audioUrl: audioRes.downloadUrl,
        duration: 180,
        playCount: 0,
        streams: 0,
        likes: 0,
        genre,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        releaseDate: releaseDate || new Date().toISOString().split('T')[0],
        description,
        lyrics,
        price,
        editions,
        royaltySplits,
        minted: 1,
        isNFT: true,
        metadataUrl: metadataRes.downloadUrl,
        createdAt: Date.now()
      };

      await addUserTrack(newTrack);

      setUploadStep('success');
      toast.success(`🎉 "${title}" minted as an NFT successfully!`, {
        id: toastId,
        description: "Registered on TON and added to your creator catalog."
      });
      addNotification("NFT minted successfully!", "success");
      
      setTimeout(() => {
        navigate('/profile');
      }, 2000);
    } catch (error: any) {
      console.error("Minting failed:", error);
      const errMsg = error?.message || "Minting failed. Please check wallet connection and try again.";
      toast.error(`Minting failed: ${errMsg}`, { id: toastId });
      addNotification(errMsg, "error");
      setUploadStep('idle');
    } finally {
      setIsUploading(false);
    }
  };

  const overallUploadProgress = Math.round((audioUploadProgress + coverUploadProgress) / 2);

  return (
    <div className="min-h-screen bg-[#080D1A] text-white pb-48 relative overflow-x-clip">
      <div className="fixed inset-0 opacity-10 blur-[120px] pointer-events-none z-0">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-500 rounded-full translate-y-1/2 -translate-x-1/2" />
      </div>

      <div className="relative z-10 w-full max-w-full p-6 space-y-8">
        
        {/* Mode Toggle */}
        <div className="flex bg-white/5 p-1 rounded-2xl border border-white/10">
          <button 
            onClick={() => setMode('single')}
            className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${mode === 'single' ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/20' : 'text-white/40 hover:text-white'}`}
          >
            Single Track
          </button>
          <button 
            onClick={() => setMode('batch')}
            className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${mode === 'batch' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'text-white/40 hover:text-white'}`}
          >
            Batch Upload
          </button>
        </div>

        {/* Global Cover Art Drag-and-Drop Zone */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
               {mode === 'single' ? 'Cover Art (Drag & Drop)' : 'Default Cover Art (Drag & Drop)'}
            </label>
            <button
              type="button"
              onClick={() => openDriveModal('image')}
              className="text-[9px] bg-white/5 hover:bg-cyan-500/20 text-cyan-400 px-3 py-1 rounded-full flex items-center gap-1.5 font-bold uppercase tracking-widest transition-all cursor-pointer"
            >
              <Folder className="w-3 h-3 text-cyan-400" />
              Import Cover from Google Drive
            </button>
          </div>
          <div 
            onClick={() => coverInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsCoverDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsCoverDragging(false); }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsCoverDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleCoverSelected(file);
            }}
            className={`aspect-square sm:aspect-[21/9] w-48 mx-auto sm:w-full rounded-[var(--tj-radius-lg,10px)] bg-white/5 border border-dashed ${isCoverDragging ? 'border-cyan-400 bg-cyan-500/10 scale-[1.01]' : coverPreview ? 'border-transparent' : 'border-white/10 hover:border-cyan-500/50'} transition-all cursor-pointer overflow-hidden flex flex-col items-center justify-center group relative shadow-inner`}
          >
            {coverPreview ? (
              <img src={coverPreview} className="w-full h-full object-cover" alt="Preview" referrerPolicy="no-referrer" />
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <ImageIcon className="w-6 h-6 text-white/20 group-hover:text-cyan-500" />
                </div>
                <p className="mt-4 text-[10px] font-bold text-white/30 uppercase tracking-widest px-4 text-center">
                  Drag & drop cover art here or click to browse
                </p>
              </>
            )}
            <input 
              type="file" 
              ref={coverInputRef} 
              onChange={handleCoverChange} 
              accept={ALLOWED_IMAGE_TYPES.join(',')} 
              className="hidden" 
            />
          </div>
        </div>

        {mode === 'single' ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Audio Drag-and-Drop Zone */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                  <Music className="w-3 h-3" /> Audio File (Drag & Drop) *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDriveModal('audio')}
                    className="text-[9px] bg-white/5 hover:bg-purple-400/20 text-purple-400 px-3 py-1 rounded-full flex items-center gap-1.5 font-bold uppercase tracking-widest transition-all cursor-pointer"
                  >
                    <Folder className="w-3 h-3 text-purple-400" />
                    Import from Google Drive
                  </button>
                  {audioFile && (
                    <button
                      onClick={handleAnalyze}
                      disabled={isAnalyzing}
                      className="text-[9px] bg-white/5 px-3 py-1 rounded-full flex items-center gap-1.5 hover:bg-cyan-500/20 text-white/60 font-bold uppercase tracking-widest transition-all cursor-pointer"
                    >
                      {isAnalyzing ? <Loader2 className="animate-spin w-3 h-3"/> : <Sparkles className="w-3 h-3 text-cyan-500"/>}
                      {isAnalyzing ? 'Analyzing...' : 'Auto-Metadata'}
                    </button>
                  )}
                </div>
              </div>
              <div 
                onClick={() => audioInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsAudioDragging(true); }}
                onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsAudioDragging(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsAudioDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleAudioSelected(file);
                }}
                className={`w-full rounded-[var(--tj-radius-lg,10px)] ${isAudioDragging ? 'bg-purple-500/20 border-purple-400 scale-[1.01]' : audioFile ? 'bg-purple-500/10 border-purple-500/30' : 'bg-white/5'} border border-dashed ${!audioFile && !isAudioDragging && 'border-white/10 hover:border-purple-500/50'} transition-all cursor-pointer flex flex-col items-center justify-center p-8 group relative shadow-inner`}
              >
                {audioFile ? (
                  <div className="text-center">
                    <Music className="w-6 h-6 text-purple-400 mx-auto mb-2" />
                    <p className="text-[11px] font-bold text-white truncate max-w-[250px]">{audioFile.name}</p>
                    <p className="text-[9px] text-white/40 mt-1 uppercase font-black">{(audioFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-white/20 mb-3 group-hover:text-purple-500 transition-colors" />
                    <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest text-center">
                      Drag & drop audio file here or click to browse
                    </p>
                    <p className="text-[8px] text-white/20 uppercase tracking-[0.2em] mt-1">MP3, WAV, FLAC, AAC up to 50MB</p>
                  </>
                )}
                <input 
                  type="file" 
                  ref={audioInputRef} 
                  onChange={handleAudioChange} 
                  accept={ALLOWED_AUDIO_TYPES.join(',')} 
                  className="hidden" 
                />
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    Title *
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-cyan-500/50 transition-all text-xs font-bold"
                    placeholder="Enter track title..."
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    Genre *
                  </label>
                  <select
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-cyan-500/50 transition-all text-xs font-bold text-white"
                  >
                    <option value="" disabled>Select genre</option>
                    {['Electronic', 'Hip-hop', 'Ambient', 'Synthwave', 'Pop', 'Techno'].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    Tags (comma-separated)
                  </label>
                  <input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-cyan-500/50 transition-all text-xs font-bold"
                    placeholder="e.g. ambient, synthwave, instrumental"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    Release Date
                  </label>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-cyan-500/50 transition-all text-xs font-bold text-white [color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10 h-32 resize-none"
                  placeholder="Describe your sonic artifact..."
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Lyrics
                </label>
                <textarea
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10 h-48 resize-none"
                  placeholder="Add your lyrics here..."
                />
              </div>

              {/* Musical Properties */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-white/[0.05]">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Activity className="w-3 h-3 text-cyan-500" /> Tempo (BPM)
                  </label>
                  <input
                    type="number"
                    value={bpm}
                    onChange={(e) => setBpm(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10"
                    placeholder="120"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Music className="w-3 h-3 text-cyan-500" /> Harmonic Key
                  </label>
                  <input
                    type="text"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10"
                    placeholder="C Min"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    Explicit content
                  </label>
                  <div className="flex items-center h-[54px]">
                    <label className="relative flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={isExplicit}
                        onChange={(e) => setIsExplicit(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-white/5 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-500/80 border border-white/10" />
                      <span className="text-xs font-bold text-white/80 uppercase tracking-wide">
                        {isExplicit ? "Explicit content" : "Clean Version"}
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Coins className="w-3 h-3" /> Mint Price (GRAMS)
                  </label>
                  <input
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10"
                    placeholder="5"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Layers className="w-3 h-3" /> Edition Supply
                  </label>
                  <input
                    value={editions}
                    onChange={(e) => setEditions(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10"
                    placeholder="100"
                  />
                </div>

               <div className="space-y-4">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Percent className="w-3 h-3" /> Royalty Splits (%)
                  </label>
                  {royaltySplits.map((split, index) => (
                    <div key={index} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Wallet Address" 
                        value={split.address}
                        onChange={(e) => {
                          const newSplits = [...royaltySplits];
                          newSplits[index].address = e.target.value;
                          setRoyaltySplits(newSplits);
                        }}
                        className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs outline-none focus:border-cyan-500/50"
                      />
                      <input 
                        type="number" 
                        placeholder="%" 
                        value={split.percentage}
                        onChange={(e) => {
                          const newSplits = [...royaltySplits];
                          newSplits[index].percentage = Number(e.target.value);
                          setRoyaltySplits(newSplits);
                        }}
                        className="w-16 bg-white/5 border border-white/10 rounded-2xl px-3 py-3 text-xs outline-none focus:border-cyan-500/50"
                      />
                    </div>
                  ))}
                  <button type="button" onClick={() => setRoyaltySplits([...royaltySplits, { address: '', percentage: 0, label: 'Collaborator' }])} className="text-[10px] font-bold text-cyan-500 uppercase tracking-widest">
                    + Add Collaborator
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Batch Audio Drag-and-Drop Zone */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                  <Music className="w-3 h-3" /> Batch Audio Artifacts (Drag & Drop)
                </label>
                <button
                  type="button"
                  onClick={() => openDriveModal('audio')}
                  className="text-[9px] bg-white/5 hover:bg-purple-400/20 text-purple-400 px-3 py-1 rounded-full flex items-center gap-1.5 font-bold uppercase tracking-widest transition-all cursor-pointer"
                >
                  <Folder className="w-3 h-3 text-purple-400" />
                  Import from Google Drive
                </button>
              </div>
              <div 
                onClick={() => batchAudioInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsBatchDragging(true); }}
                onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsBatchDragging(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsBatchDragging(false);
                  const files = Array.from(e.dataTransfer.files || []);
                  if (files.length > 0) {
                    const validFiles = files.filter(file => {
                      const validation = validateFile(file, 'audio', 50);
                      return validation.isValid;
                    });
                    if (validFiles.length < files.length) {
                      addNotification(`${files.length - validFiles.length} files were invalid and skipped`, "warning");
                    }
                    const newTracks = validFiles.map(file => ({
                      id: Math.random().toString(36).substr(2, 9),
                      title: file.name.replace(/\.[^/.]+$/, ""),
                      genre: genre || "Electronic",
                      tags: tags || "",
                      releaseDate: releaseDate || new Date().toISOString().split('T')[0],
                      audioFile: file,
                      coverFile: coverFile,
                      coverPreview: coverPreview
                    }));
                    setBatchTracks(prev => [...prev, ...newTracks]);
                    addNotification(`${validFiles.length} tracks added to batch via drop`, "success");
                  }
                }}
                className={`w-full rounded-[var(--tj-radius-lg,10px)] ${isBatchDragging ? 'bg-purple-500/20 border-purple-400 scale-[1.01]' : 'bg-white/5'} border border-dashed ${!isBatchDragging && 'border-white/10 hover:border-purple-500/50'} transition-all cursor-pointer flex flex-col items-center justify-center p-10 group relative shadow-inner`}
              >
                <div className="w-12 h-12 rounded-[var(--tj-radius-md,8px)] bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6 text-white/20 group-hover:text-purple-400 transition-colors" />
                </div>
                <p className="mt-4 text-[10px] font-bold text-white/40 uppercase tracking-widest text-center">
                  Drag & drop multiple audio files here or click to browse
                </p>
                <p className="mt-2 text-[8px] text-white/20 uppercase tracking-[0.2em] text-center">MP3, WAV, FLAC, OGG, AAC, M4A up to 50MB per file</p>
                <input 
                  type="file" 
                  ref={batchAudioInputRef} 
                  onChange={handleBatchAudioChange} 
                  accept={ALLOWED_AUDIO_TYPES.join(',')} 
                  multiple
                  className="hidden" 
                />
              </div>
            </div>

            {/* Batch Track List */}
            {batchTracks.length > 0 && (
              <div className="space-y-4">
                <div className="flex justify-between items-center px-2">
                  <h3 className="text-[10px] font-black text-white/40 uppercase tracking-widest">Queue ({batchTracks.length})</h3>
                  <button 
                    onClick={() => setBatchTracks([])}
                    className="text-[9px] font-bold text-red-400 uppercase tracking-widest hover:text-red-300"
                  >
                    Clear All
                  </button>
                </div>
                <div className="space-y-3">
                  {batchTracks.map((track, index) => (
                    <motion.div 
                      key={track.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-white/5 border border-white/10 rounded-[4px] p-4 flex items-center gap-4 group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                        <Music className="w-5 h-5 text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <input 
                          value={track.title}
                          onChange={(e) => updateBatchTrack(track.id, { title: e.target.value })}
                          className="w-full bg-transparent border-none outline-none text-xs font-bold text-white placeholder:text-white/20 p-0"
                          placeholder="Track Title"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input 
                            value={track.genre}
                            onChange={(e) => updateBatchTrack(track.id, { genre: e.target.value })}
                            className="w-full bg-black/40 border border-white/10 rounded px-2 py-1 outline-none text-[10px] font-bold text-white/80"
                            placeholder="Genre"
                          />
                          <input 
                            value={track.tags}
                            onChange={(e) => updateBatchTrack(track.id, { tags: e.target.value })}
                            className="w-full bg-black/40 border border-white/10 rounded px-2 py-1 outline-none text-[10px] font-bold text-white/80"
                            placeholder="Tags (comma-separated)"
                          />
                          <input 
                            type="date"
                            value={track.releaseDate}
                            onChange={(e) => updateBatchTrack(track.id, { releaseDate: e.target.value })}
                            className="w-full bg-black/40 border border-white/10 rounded px-2 py-1 outline-none text-[10px] font-bold text-white/80 [color-scheme:dark]"
                            placeholder="Release Date"
                          />
                        </div>
                      </div>
                      <button 
                        onClick={() => removeBatchTrack(track.id)}
                        className="p-2 text-white/20 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <CheckCircle2 className="w-4 h-4 rotate-45" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Common Description */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2">
                <FileText className="w-3 h-3" /> Common Description (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 outline-none focus:border-cyan-500/50 transition-all text-sm font-bold placeholder:text-white/10 h-24 resize-none"
                placeholder="Description for all tracks in this batch..."
              />
            </div>
          </div>
        )}

        {/* Granular Real-Time Progress Bars Section */}
        <div className="pt-8 space-y-4">
          {isUploading && (
            <div className="space-y-4 bg-white/5 p-4 sm:p-5 rounded-2xl border border-white/10 shadow-xl backdrop-blur-md animate-in fade-in duration-300">
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                <span className="text-white/60">Transmission & Processing</span>
                <span className="text-cyan-400 font-mono font-bold">{overallUploadProgress}% Overall</span>
              </div>

              {/* Audio Upload Granular Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-white/50">
                  <span className="flex items-center gap-1.5">
                    <Music className="w-3 h-3 text-purple-400" /> Audio File Upload (Firebase Storage)
                  </span>
                  <span className="font-mono">{audioUploadProgress}%</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
                  <div 
                    className="bg-gradient-to-r from-purple-600 to-indigo-500 h-full transition-all duration-300 ease-out shadow-[0_0_12px_rgba(168,85,247,0.6)]" 
                    style={{ width: `${audioUploadProgress}%` }}
                  />
                </div>
              </div>

              {/* Artwork Processing Granular Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-white/50">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3 h-3 text-cyan-400" /> Artwork Processing & Upload (Firebase Storage)
                  </span>
                  <span className="font-mono">{coverUploadProgress}%</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
                  <div 
                    className="bg-gradient-to-r from-cyan-500 to-teal-400 h-full transition-all duration-300 ease-out shadow-[0_0_12px_rgba(8,145,178,0.6)]" 
                    style={{ width: `${coverUploadProgress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={isUploading || 
              (mode === 'single' && (!title.trim() || !genre || !audioFile || !coverFile)) || 
              (mode === 'batch' && (batchTracks.length === 0 || batchTracks.some(t => !t.title.trim() || !t.genre)))}
            className="w-full bg-[#0891b2] text-black font-black text-[12px] uppercase tracking-[0.3em] py-5 rounded-2xl shadow-[0_10px_30px_rgba(8,145,178,0.3)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale disabled:hover:scale-100 cursor-pointer"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Transmitting ({overallUploadProgress}%)
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                {mode === 'single' ? 'Upload Track' : `Upload ${batchTracks.length} Tracks`}
              </>
            )}
          </button>

          {mode === 'single' && (
            <button
              onClick={handleMint}
              disabled={isUploading || !title.trim() || !genre || !audioFile || !coverFile}
              className="w-full bg-purple-600 text-white font-black text-[12px] uppercase tracking-[0.3em] py-5 rounded-2xl shadow-[0_10px_30px_rgba(147,51,234,0.3)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale disabled:hover:scale-100 cursor-pointer"
            >
              <Sparkles className="w-5 h-5 fill-current" />
              Mint NFT Protocol
            </button>
          )}
        </div>
      </div>

      {/* Success Overlay */}
      <AnimatePresence>
        {uploadStep === 'success' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center space-y-6"
            >
              <div className="w-24 h-24 bg-cyan-500/20 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-12 h-12 text-cyan-400" />
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tighter">Transmission Complete</h2>
              <p className="text-white/40 text-sm font-bold uppercase tracking-widest">
                {mode === 'single' ? 'Your sonic artifact is now live.' : `${batchTracks.length} artifacts synchronized successfully.`}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <GoogleDriveImportModal
        isOpen={driveModalOpen}
        onClose={() => setDriveModalOpen(false)}
        onFileSelected={handleDriveFileSelected}
        fileType={driveModalType}
      />
    </div>
  );
}
