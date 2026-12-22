import React, { useState } from 'react';
import { X, Upload, Music, Image as ImageIcon, CheckCircle2, Loader2, FileAudio, Shield, Cloud, Database, Zap, Sparkles } from 'lucide-react';
import { useAudio } from '@/contexts/AudioContext';
import { getPlaceholderImage, validateFile, ALLOWED_IMAGE_TYPES, ALLOWED_AUDIO_TYPES } from '@/lib/utils';
import { Track } from '@/types';
import { uploadAudio, uploadCover, uploadToPinata, uploadJSONToPinata } from '@/services/storageService';
import { mintTonJamNFT } from '@/services/tonService';
import { useTonConnectUI } from '@tonconnect/ui-react';
import MintingProgressOverlay, { MintingStep } from './MintingProgressOverlay';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface TrackUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TrackUploadModal: React.FC<TrackUploadModalProps> = ({ isOpen, onClose }) => {
  const { addUserTrack, addNotification, userProfile } = useAudio();
  const [tonConnectUI] = useTonConnectUI();
  const [isUploading, setIsUploading] = useState(false);
  const [showMintingOverlay, setShowMintingOverlay] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);
  const [mintingMessage, setMintingMessage] = useState('');
  const [mintingSteps, setMintingSteps] = useState<MintingStep[]>([
    { id: 'ipfs', label: 'IPFS Signal Uplink', status: 'pending', icon: Cloud, description: 'Uploading high-fidelity audio to decentralized storage' },
    { id: 'metadata', label: 'Metadata Neural Forge', status: 'pending', icon: Database, description: 'Generating cryptographic artifact metadata' },
    { id: 'blockchain', label: 'Blockchain Synchronization', status: 'pending', icon: Zap, description: 'Registering asset on the TON ledger' },
  ]);

  const updateStepStatus = (id: string, status: MintingStep['status'], description?: string) => {
    setMintingSteps(prev => prev.map(step => 
      step.id === id ? { ...step, status, ...(description ? { description } : {}) } : step
    ));
  };

  const [audioProgress, setAudioProgress] = useState(0);
  const [coverProgress, setCoverProgress] = useState(0);
  const [step, setStep] = useState(1);
  
  const [uploadMethod, setUploadMethod] = useState<'upload' | 'link'>('upload');
  const [formData, setFormData] = useState({
    title: '',
    genre: 'Electronic',
    description: '',
    isNFT: false,
    price: '1.0',
    streamingPrice: '0.01',
    listingType: 'fixed' as 'fixed' | 'auction',
    auctionDuration: '7',
    editions: '1',
    rarity: 'Common',
    royaltySplits: [{ address: userProfile?.walletAddress || '', percentage: 100 }] as { address: string; percentage: number }[],
    isDrmProtected: false,
    watermarkText: 'TonJam Cryptographic Proof',
    externalAudioUrl: '',
    externalCoverUrl: '',
  });

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string>('');
  const [coverPreview, setCoverPreview] = useState<string>('');

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.genre) {
      addNotification("Please provide title and genre.", "warning");
      return;
    }

    if (uploadMethod === 'upload' && (!audioFile || !coverFile)) {
      addNotification("Please provide audio file and cover art.", "warning");
      return;
    }

    if (uploadMethod === 'link' && (!formData.externalAudioUrl || !formData.externalCoverUrl)) {
      addNotification("Please provide external audio and cover URLs.", "warning");
      return;
    }

    if (formData.isNFT && !userProfile?.walletAddress) {
      addNotification("Please connect your wallet to mint NFTs.", "warning");
      return;
    }

    setIsUploading(true);
    setAudioProgress(0);
    setCoverProgress(0);
    
    // Start Minting Overlay for NFT or regular upload
    setShowMintingOverlay(true);
    setOverallProgress(5);
    setMintingMessage("Initializing decentralized uplink...");
    
    try {
      let audioUrl = formData.externalAudioUrl;
      let coverUrl = formData.externalCoverUrl;
      let audioIpfsUrl = "";
      let coverIpfsUrl = "";

      if (uploadMethod === 'upload') {
        const audioValidation = validateFile(audioFile!, 'audio', 50);
        if (!audioValidation.isValid) throw new Error(audioValidation.error);
        const coverValidation = validateFile(coverFile!, 'image', 10);
        if (!coverValidation.isValid) throw new Error(coverValidation.error);

        // STEP 1: Resilient Upload (Firebase Storage -> Pinata IPFS -> Server /api/upload)
        updateStepStatus('ipfs', 'processing');
        setMintingMessage(formData.isNFT ? "Broadcasting frequency to IPFS nodes..." : "Uploading audio and cover artwork...");

        const [audioRes, coverRes] = await Promise.all([
          uploadAudio(audioFile!, (p) => {
            setAudioProgress(p);
            setOverallProgress(Math.max(10, Math.min(48, Math.round(p * 0.48))));
          }),
          uploadCover(coverFile!, (p) => {
            setCoverProgress(p);
          })
        ]);

        audioUrl = audioRes.downloadUrl;
        coverUrl = coverRes.downloadUrl;

        // Ensure IPFS URLs are pinned when minting an NFT (reuse if uploadAudio/uploadCover already returned IPFS)
        if (formData.isNFT) {
          audioIpfsUrl = audioUrl.includes('/ipfs/') ? audioUrl : await uploadToPinata(audioFile!);
          coverIpfsUrl = coverUrl.includes('/ipfs/') ? coverUrl : await uploadToPinata(coverFile!);
        } else {
          audioIpfsUrl = audioUrl.includes('/ipfs/') ? audioUrl : '';
          coverIpfsUrl = coverUrl.includes('/ipfs/') ? coverUrl : '';
        }

        setOverallProgress(50);
        updateStepStatus('ipfs', 'completed', formData.isNFT ? "Files stabilized in IPFS matrix" : "Media uploaded successfully");
      }
      
      // STEP 2: Metadata Forge
      updateStepStatus('metadata', 'processing');
      setMintingMessage("Forging cryptographic artifact metadata...");
      setOverallProgress(60);

      const metadata = {
        name: formData.title,
        description: formData.description,
        image: coverIpfsUrl || coverUrl,
        audio: audioIpfsUrl || audioUrl,
        attributes: [
          { trait_type: 'Genre', value: formData.genre },
          { trait_type: 'Rarity', value: formData.rarity },
          { trait_type: 'Type', value: formData.isNFT ? 'NFT' : 'Streaming' }
        ],
        tonjam_metadata: {
          drm: formData.isDrmProtected,
          watermark: formData.watermarkText,
          royalty_splits: formData.royaltySplits
        }
      };

      let metadataIpfsUrl = '';
      if (formData.isNFT) {
        metadataIpfsUrl = await uploadJSONToPinata(metadata);
      } else {
        try {
          metadataIpfsUrl = await uploadJSONToPinata(metadata);
        } catch (metaErr) {
          console.warn('[TrackUploadModal] Optional metadata IPFS pin skipped for streaming track:', metaErr);
        }
      }
      updateStepStatus('metadata', 'completed', metadataIpfsUrl ? "Metadata forged and pinned" : "Track metadata prepared");
      setOverallProgress(75);

      // STEP 3: Blockchain Sync
      if (formData.isNFT) {
        updateStepStatus('blockchain', 'processing');
        setMintingMessage("Awaiting wallet approval...");
        setOverallProgress(80);
        
        try {
          // mintTonJamNFT returns true when the wallet approves the transaction
          const success = await mintTonJamNFT(
            tonConnectUI,
            userProfile?.walletAddress || '',
            metadataIpfsUrl
          );

          if (success) {
            setMintingMessage("Synchronizing with TON ledger...");
            setOverallProgress(90);
            
            // Simulate/Monitor actual blockchain confirmation
            await new Promise<void>((resolve, reject) => {
              import('@/services/tonService').then(m => {
                m.monitorTransaction(metadataIpfsUrl, (status) => {
                  if (status === 'confirming') {
                    setMintingMessage("Neural network confirming transaction...");
                    setOverallProgress(95);
                  } else if (status === 'success') {
                    updateStepStatus('blockchain', 'completed', "Artifact registered on TON ledger");
                    setOverallProgress(100);
                    setMintingMessage("Minting successful!");
                    resolve();
                  } else if (status === 'failed') {
                    updateStepStatus('blockchain', 'error', "Transaction failed on-chain");
                    reject(new Error("On-chain confirmation failed"));
                  }
                });
              });
            });
          } else {
            throw new Error("Minting transaction failed or was rejected");
          }
        } catch (err: any) {
          updateStepStatus('blockchain', 'error', err.message || "Transaction failed");
          throw err;
        }
      } else {
        // Skip blockchain for non-NFT, just complete
        updateStepStatus('blockchain', 'completed', "Asset registered on TonJam Protocol");
        setOverallProgress(100);
      }
      
      const trackId = `u-${Date.now()}`;
      const newTrack: Track = {
        id: trackId,
        songId: `song-${trackId}`,
        title: formData.title,
        artist: userProfile?.name || 'TonJam Artist',
        artistId: userProfile?.uid || '',
        coverUrl: coverUrl,
        audioUrl: audioUrl,
        audioIpfsUrl: audioIpfsUrl || audioUrl,
        coverIpfsUrl: coverIpfsUrl || coverUrl,
        metadataIpfsUrl: metadataIpfsUrl,
        duration: 180,
        genre: formData.genre,
        description: formData.description,
        isNFT: formData.isNFT,
        price: formData.isNFT ? formData.price : undefined,
        streamingPrice: formData.streamingPrice,
        royaltySplits: formData.isNFT ? formData.royaltySplits : undefined,
        rarity: formData.isNFT ? formData.rarity : undefined,
        playCount: 0,
        likes: 0,
        releaseDate: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString(),
        artistVerified: !!userProfile?.isVerifiedArtist,
        isDrmProtected: formData.isDrmProtected,
        watermarkText: formData.isDrmProtected ? formData.watermarkText : undefined,
      };

      await addUserTrack(newTrack);
      
      // Keep overlay visible for a second to show completion
      setTimeout(() => {
        setShowMintingOverlay(false);
        setStep(3);
        addNotification("Track added successfully", "success");
      }, 1500);

    } catch (error) {
      console.error("Upload failed:", error);
      addNotification(error instanceof Error ? error.message : "Failed to upload track", "error");
      // Keep overlay visible but in error state for a moment
      setTimeout(() => setShowMintingOverlay(false), 3000);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'audio' | 'cover') => {
    const file = e.target.files?.[0];
    if (file) {
      if (type === 'audio') {
        const validation = validateFile(file, 'audio', 50);
        if (!validation.isValid) {
          addNotification(validation.error || "Invalid file", "error");
          e.target.value = '';
          return;
        }
      } else {
        const validation = validateFile(file, 'image', 10);
        if (!validation.isValid) {
          addNotification(validation.error || "Invalid file", "error");
          e.target.value = '';
          return;
        }
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'audio') {
          setAudioFile(file);
          setAudioPreview(reader.result as string);
        } else {
          setCoverFile(file);
          setCoverPreview(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setFormData({
      title: '',
      genre: 'Electronic',
      description: '',
      isNFT: false,
      price: '1.0',
      streamingPrice: '0.01',
      listingType: 'fixed',
      auctionDuration: '7',
      editions: '1',
      rarity: 'Common',
      royaltySplits: [{ address: userProfile?.walletAddress || '', percentage: 100 }],
      isDrmProtected: false,
      watermarkText: 'TonJam Cryptographic Proof',
      externalAudioUrl: '',
      externalCoverUrl: '',
    });
    setAudioFile(null);
    setCoverFile(null);
    setAudioPreview('');
    setCoverPreview('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
      <MintingProgressOverlay 
        isVisible={showMintingOverlay}
        steps={mintingSteps}
        overallProgress={overallProgress}
        currentMessage={mintingMessage}
      />
      <DialogContent className="max-w-2xl bg-background border border-border p-6 shadow-2xl rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground tracking-tighter uppercase">
            {step === 3 ? 'Upload Complete' : 'Forge New Frequency'}
          </DialogTitle>
          <DialogDescription className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
            {step === 1 && 'Step 1: Audio & Metadata'}
            {step === 2 && 'Step 2: Review & Broadcast'}
            {step === 3 && 'Frequency synchronized with network'}
          </DialogDescription>
        </DialogHeader>
        <div className="p-2">
          {step === 1 && (
            <form 
              onSubmit={(e) => { 
                e.preventDefault(); 
                if (formData.title && formData.genre && (uploadMethod === 'link' || (audioFile && coverFile))) {
                  setStep(2); 
                } else {
                  addNotification("Please fill in all required fields", "warning");
                }
              }} 
              className="space-y-4"
            >
              <div className="flex gap-2 p-1 bg-foreground/[0.03] rounded-lg">
                <button
                  type="button"
                  onClick={() => setUploadMethod('upload')}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all ${uploadMethod === 'upload' ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  Upload Files
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMethod('link')}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all ${uploadMethod === 'link' ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  External Link
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left: Upload Area */}
                <div className="space-y-2">
                  {uploadMethod === 'upload' ? (
                    <>
                      <div className="relative group">
                        <input 
                          type="file" 
                          accept={ALLOWED_AUDIO_TYPES.join(',')} 
                          onChange={(e) => handleFileChange(e, 'audio')} 
                          className="hidden" 
                          id="audio-upload-modal" 
                        />
                        <label 
                          htmlFor="audio-upload-modal"
                          className="aspect-square rounded-[4px] border border-dashed border-blue-500/40 bg-foreground/[0.02] flex flex-col items-center justify-center p-2 group hover:border-neutral-500/50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { document.getElementById('audio-upload-modal')?.click(); e.preventDefault(); } }}
                          aria-label="Select Audio File"
                        >
                          {audioPreview ? (
                            <div className="text-center">
                              <FileAudio className="h-8 w-8 text-blue-500 mb-2 mx-auto" />
                              <p className="text-[10px] font-bold text-foreground uppercase truncate px-2">Audio Loaded</p>
                            </div>
                          ) : (
                            <>
                              <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                <Music className="h-8 w-8 text-blue-500" />
                              </div>
                              <p className="text-[10px] font-bold text-foreground uppercase tracking-widest text-center">Select Audio File</p>
                              <p className="text-[8px] text-muted-foreground/50 uppercase tracking-widest mt-2">MP3, WAV, FLAC, OGG, AAC, M4A (Max 50MB)</p>
                            </>
                          )}
                        </label>
                      </div>
                      
                      <div className="relative group">
                        <input 
                          type="file" 
                          accept={ALLOWED_IMAGE_TYPES.join(',')} 
                          onChange={(e) => handleFileChange(e, 'cover')} 
                          className="hidden" 
                          id="cover-upload-modal" 
                        />
                        <label 
                          htmlFor="cover-upload-modal"
                          className="aspect-video rounded-[4px] border border-blue-500/40 bg-foreground/[0.02] flex flex-col items-center justify-center p-2 group hover:border-neutral-500/50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 overflow-hidden"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { document.getElementById('cover-upload-modal')?.click(); e.preventDefault(); } }}
                          aria-label="Add Cover Art"
                        >
                          {coverPreview ? (
                            <img src={coverPreview} className="w-full h-full object-cover" alt="Preview" referrerPolicy="no-referrer" />
                          ) : (
                            <>
                              <ImageIcon className="h-6 w-6 text-muted-foreground/50 mb-2 group-hover:text-blue-500 transition-colors" />
                              <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">Add Cover Art</p>
                            </>
                          )}
                        </label>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-4 p-4 glass rounded-lg">
                      <div className="space-y-2">
                        <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2">
                          <Music className="w-3 h-3" /> Audio URL
                        </label>
                        <Input 
                          type="url" 
                          value={formData.externalAudioUrl}
                          onChange={(e) => setFormData({...formData, externalAudioUrl: e.target.value})}
                          placeholder="https://example.com/track.mp3"
                          className="bg-background/50"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest flex items-center gap-2">
                          <ImageIcon className="w-3 h-3" /> Cover Image URL
                        </label>
                        <Input 
                          type="url" 
                          value={formData.externalCoverUrl}
                          onChange={(e) => setFormData({...formData, externalCoverUrl: e.target.value})}
                          placeholder="https://example.com/cover.jpg"
                          className="bg-background/50"
                        />
                        {formData.externalCoverUrl && (
                          <div className="mt-2 aspect-video rounded overflow-hidden border border-border/50">
                            <img 
                              src={formData.externalCoverUrl} 
                              alt="Cover preview" 
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = getPlaceholderImage('invalid-link');
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Metadata */}
                <div className="space-y-2">
                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Track Title</label>
                    <Input 
                      type="text" 
                      id="track-title"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      placeholder="Enter title..."
                      required
                      aria-required="true"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Description</label>
                    <Textarea 
                      id="track-description"
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      className="min-h-[100px]"
                      placeholder="Tell us about your track..."
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Genre</label>
                  <Select value={formData.genre} onValueChange={(value) => setFormData({...formData, genre: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Genre" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Electronic">Electronic</SelectItem>
                        <SelectItem value="Techno">Techno</SelectItem>
                        <SelectItem value="Ambient">Ambient</SelectItem>
                        <SelectItem value="Synthwave">Synthwave</SelectItem>
                        <SelectItem value="Pop">Pop</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Streaming Price (GRAM)</label>
                    <input 
                      type="number" 
                      id="streaming-price"
                      step="0.01"
                      value={formData.streamingPrice}
                      onChange={(e) => setFormData({...formData, streamingPrice: e.target.value})}
                      className="w-full bg-foreground/[0.03] border border-border/50 rounded-[4px] p-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Release Type</label>
                    <div className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, isNFT: false})}
                        className={`flex-1 py-2 rounded-[4px] text-[8px] font-bold uppercase tracking-widest transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${!formData.isNFT ? 'bg-blue-600 text-white' : 'bg-muted/50 text-muted-foreground'}`}
                      >
                        Streaming
                      </button>
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, isNFT: true})}
                        className={`flex-1 py-2 rounded-[4px] text-[8px] font-bold uppercase tracking-widest transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${formData.isNFT ? 'bg-amber-600 text-white' : 'bg-muted/50 text-muted-foreground'}`}
                      >
                        NFT Asset
                      </button>
                    </div>
                  </div>

                  {/* Content Protection & DRM (Sleek layout with zero border lines) */}
                  <div className="p-3 bg-blue-500/5 rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-black text-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-blue-500" /> Content Protection (DRM)
                        </span>
                        <span className="text-[7px] font-bold text-muted-foreground/60 uppercase tracking-widest">
                          Restrict stream downloads & lock media source
                        </span>
                      </div>
                      <input 
                        type="checkbox"
                        id="drm-toggle"
                        checked={formData.isDrmProtected}
                        onChange={(e) => setFormData({...formData, isDrmProtected: e.target.checked})}
                        className="w-4 h-4 rounded cursor-pointer accent-blue-500"
                      />
                    </div>

                    {formData.isDrmProtected && (
                      <div className="space-y-2 animate-in fade-in duration-200">
                        <label className="text-[8px] font-bold text-blue-400 uppercase tracking-widest">Acoustic / Digital Watermark Stamp</label>
                        <input 
                          type="text"
                          value={formData.watermarkText}
                          onChange={(e) => setFormData({...formData, watermarkText: e.target.value})}
                          placeholder="e.g. Cryptographic TON Signature"
                          className="w-full bg-foreground/[0.03] border-none rounded-[4px] p-2 text-[10px] text-foreground outline-none focus-visible:ring-1 focus-visible:ring-blue-500"
                        />
                        <p className="text-[7px] text-muted-foreground uppercase tracking-widest leading-normal">
                          Injects a persistent, non-destructive acoustic signature and metadata stamp into public playback channels.
                        </p>
                      </div>
                    )}
                  </div>

                  {formData.isNFT && (
                    <div className="space-y-4 animate-in slide-in-from-top-2">
                      <div className="space-y-2">
                        <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Listing Type</label>
                        <div className="grid grid-cols-2 gap-2 bg-foreground/[0.03] p-1 rounded-[4px]">
                          <button
                            type="button"
                            onClick={() => setFormData({...formData, listingType: 'fixed'})}
                            className={`py-1.5 text-[10px] font-bold rounded-[4px] transition-all ${formData.listingType === 'fixed' ? 'bg-blue-500 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                          >
                            Fixed Price
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormData({...formData, listingType: 'auction'})}
                            className={`py-1.5 text-[10px] font-bold rounded-[4px] transition-all ${formData.listingType === 'auction' ? 'bg-amber-500 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                          >
                            Auction
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">
                            {formData.listingType === 'auction' ? 'Starting Bid (GRAM)' : 'Mint Price (GRAM)'}
                          </label>
                          <input 
                            type="number" 
                            step="0.1"
                            value={formData.price}
                            onChange={(e) => setFormData({...formData, price: e.target.value})}
                            className="w-full bg-foreground/[0.03] border border-border/50 rounded-[4px] p-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
                          />
                        </div>

                        {formData.listingType === 'auction' ? (
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Duration (Days)</label>
                            <select 
                              value={formData.auctionDuration || '7'}
                              onChange={(e) => setFormData({...formData, auctionDuration: e.target.value})}
                              className="w-full bg-foreground/[0.03] border border-border/50 rounded-[4px] p-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
                            >
                              <option value="1">1 Day</option>
                              <option value="3">3 Days</option>
                              <option value="7">7 Days</option>
                              <option value="14">14 Days</option>
                            </select>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Editions</label>
                            <input 
                              type="number" 
                              value={formData.editions}
                              onChange={(e) => setFormData({...formData, editions: e.target.value})}
                              className="w-full bg-foreground/[0.03] border border-border/50 rounded-[4px] p-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
                            />
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Rarity Gradient</label>
                        <select 
                          value={formData.rarity}
                          onChange={(e) => setFormData({...formData, rarity: e.target.value})}
                          className="w-full bg-foreground/[0.03] border border-border/50 rounded-[4px] p-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
                        >
                          <option value="Common">Common</option>
                          <option value="Uncommon">Uncommon</option>
                          <option value="Rare">Rare</option>
                          <option value="Legendary">Legendary</option>
                          <option value="Mythic">Mythic</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <label className="text-[9px] font-bold text-muted-foreground/50 uppercase tracking-widest">Royalty Configuration (%)</label>
                          <button 
                            type="button"
                            onClick={() => {
                              const newSplits = [...formData.royaltySplits, { address: '', percentage: 0 }];
                              setFormData({...formData, royaltySplits: newSplits});
                            }}
                            className="text-[9px] font-bold text-blue-500 hover:text-blue-400 transition-colors uppercase tracking-[0.2em]"
                          >
                            + Add Node
                          </button>
                        </div>
                        <div className="space-y-2 max-h-32 overflow-y-auto pr-2 no-scrollbar">
                          {formData.royaltySplits.map((split, idx) => (
                            <div key={idx} className="flex gap-2 items-center">
                              <input 
                                type="text"
                                placeholder="TON Wallet Address"
                                value={split.address}
                                onChange={(e) => {
                                  const newSplits = [...formData.royaltySplits];
                                  newSplits[idx].address = e.target.value;
                                  setFormData({...formData, royaltySplits: newSplits});
                                }}
                                className="flex-1 bg-foreground/[0.02] border border-border/50 rounded-[4px] p-1.5 text-[10px] text-foreground outline-none"
                              />
                              <input 
                                type="number"
                                placeholder="%"
                                value={split.percentage}
                                onChange={(e) => {
                                  const newSplits = [...formData.royaltySplits];
                                  newSplits[idx].percentage = parseInt(e.target.value || '0');
                                  setFormData({...formData, royaltySplits: newSplits});
                                }}
                                className="w-16 bg-foreground/[0.02] border border-border/50 rounded-[4px] p-1.5 text-[10px] text-foreground outline-none"
                              />
                              <button 
                                type="button"
                                onClick={() => {
                                  const newSplits = formData.royaltySplits.filter((_, i) => i !== idx);
                                  setFormData({...formData, royaltySplits: newSplits});
                                }}
                                className="text-muted-foreground/40 hover:text-red-500 transition-colors"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                          <div className="text-[8px] font-bold text-right text-muted-foreground/40 mt-1">
                            Total Split: {formData.royaltySplits.reduce((s, c) => s + c.percentage, 0)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 flex gap-2">
                <Button
                  type="button" 
                  onClick={resetAndClose}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit"
                  disabled={!formData.title || !formData.genre || (uploadMethod === 'upload' ? (!audioFile || !coverFile) : (!formData.externalAudioUrl || !formData.externalCoverUrl))}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:grayscale"
                >
                  Next Step
                </Button>
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-2">
              <div className="p-2 bg-foreground/[0.02] border border-blue-500/30 rounded-[4px] space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-24 h-24 rounded-[4px] bg-neutral-900 overflow-hidden border border-blue-500/40">
                    <img src={coverPreview || getPlaceholderImage(formData.title || 'track-preview')} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-foreground uppercase tracking-tight">{formData.title || 'Untitled Frequency'}</h3>
                    <p className="text-[10px] font-bold text-blue-500 uppercase tracking-[0.3em] mt-2">{formData.genre}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${audioFile ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">{audioFile ? 'Audio Ready' : 'Audio Missing'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${coverFile ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">{coverFile ? 'Cover Ready' : 'Cover Missing'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 bg-background/40 rounded-[4px] border border-blue-500/30">
                    <p className="text-[8px] font-bold text-muted-foreground/50 uppercase tracking-widest mb-2">Release Type</p>
                    <p className="text-xs font-bold text-foreground uppercase">{formData.isNFT ? 'NFT Asset' : 'Standard Streaming'}</p>
                  </div>
                  <div className="p-2 bg-background/40 rounded-[4px] border border-blue-500/30">
                    <p className="text-[8px] font-bold text-muted-foreground/50 uppercase tracking-widest mb-2">Network Fee</p>
                    <p className="text-xs font-bold text-foreground uppercase">~0.02 GRAM</p>
                  </div>
                </div>

                {formData.isDrmProtected && (
                  <div className="p-2.5 bg-blue-500/5 rounded-[4px] flex items-center justify-between">
                    <div>
                      <p className="text-[8px] font-bold text-blue-400 uppercase tracking-widest">DRM Protection Status</p>
                      <p className="text-[9px] font-black text-foreground uppercase tracking-wider">Acoustic Watermark Active</p>
                    </div>
                    <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded text-[7px] font-black uppercase tracking-wider max-w-[150px] truncate">
                      {formData.watermarkText || 'TON Signed'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                {isUploading ? (
                  <div className="w-full space-y-2">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                      <span className="text-muted-foreground">Uploading Audio</span>
                      <span className="text-blue-500">{Math.round(audioProgress)}%</span>
                    </div>
                    <div className="w-full h-1 bg-muted/50 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${audioProgress}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest mt-2">
                      <span className="text-muted-foreground">Uploading Cover</span>
                      <span className="text-blue-500">{Math.round(coverProgress)}%</span>
                    </div>
                    <div className="w-full h-1 bg-muted/50 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${coverProgress}%` }} />
                    </div>
                  </div>
                ) : (
                  <>
                    <button 
                      onClick={() => setStep(1)}
                      disabled={isUploading}
                      className="flex-1 py-2 bg-muted/50 text-foreground rounded-[4px] font-bold text-[10px] uppercase tracking-widest hover:bg-muted transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      Back
                    </button>
                    <button 
                      onClick={handleUpload}
                      disabled={isUploading}
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-foreground rounded-[4px] font-bold text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Upload className="h-4 w-4" />
                      Confirm & Broadcast
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="py-2 flex flex-col items-center text-center space-y-2">
              <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 mb-2 animate-in zoom-in duration-500">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h3 className="text-[20px] font-bold text-foreground tracking-tighter uppercase">Broadcast Successful</h3>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.3em] max-w-xs leading-relaxed">
                Your frequency has been synchronized with the TON network and is now available for streaming.
              </p>
              <button 
                onClick={resetAndClose}
                className="mt-2 px-2 py-2 bg-foreground text-background rounded-[4px] font-bold text-[10px] uppercase tracking-widest hover:scale-105 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Return to Library
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TrackUploadModal;
