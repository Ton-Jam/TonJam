import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Upload, Loader2, Link2, Twitter, Instagram, Globe, MessageSquare, ArrowLeft, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAudio } from '@/contexts/AudioContext';
import LoadingScreen from '@/components/LoadingScreen';
import { uploadFile } from '@/services/storageService';
import { db, auth, handleFirestoreError, OperationType } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { getPlaceholderImage, validateFile, ALLOWED_IMAGE_TYPES } from '@/lib/utils';
import { cleanUpdateData } from '@/lib/firebase';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

const EditProfile: React.FC = () => {
  const { userProfile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { addNotification } = useAudio();

  const [name, setName] = useState(userProfile?.name || '');
  const [username, setUsername] = useState(userProfile?.username || '');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar || '');
  const [bannerUrl, setBannerUrl] = useState(userProfile?.bannerUrl || '');
  const [socials, setSocials] = useState(userProfile?.socials || {});

  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    if (userProfile) {
      setName((prev) => prev || userProfile.name || '');
      setUsername((prev) => prev || userProfile.username || '');
      setBio((prev) => prev || userProfile.bio || '');
      setAvatarUrl((prev) => prev || userProfile.avatar || '');
      setBannerUrl((prev) => prev || userProfile.bannerUrl || '');
      setSocials((prev) => (Object.keys(prev).length > 0 ? prev : userProfile.socials || {}));
    }
  }, [userProfile]);

  React.useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  if (!userProfile) return <LoadingScreen />;

  const startCamera = async () => {
    setCameraError(null);
    setIsCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false
      });
      setCameraStream(stream);
    } catch (err: any) {
      console.error("Camera access error:", err);
      let message = "Failed to access camera.";
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        message = "Camera permission level denied by browser.";
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        message = "No video input devices found on this client.";
      }
      setCameraError(message);
      addNotification("Could not access camera.", "error");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
        canvas.width = size;
        canvas.height = size;
        
        const sx = video.videoWidth ? (video.videoWidth - size) / 2 : 0;
        const sy = video.videoHeight ? (video.videoHeight - size) / 2 : 0;
        
        context.drawImage(
          video,
          sx, sy, size, size,
          0, 0, size, size
        );

        canvas.toBlob(async (blob) => {
          if (blob) {
            setIsUploading(true);
            try {
              const storagePath = `users/${userProfile.uid}/avatar.png`;
              const file = new File([blob], "camera_avatar.png", { type: "image/png" });
              const { downloadUrl } = await uploadFile(file, storagePath);
              setAvatarUrl(downloadUrl);
              addNotification("Profile snapshot captured successfully.", "success");
              toast.success("Portrait Captured", { description: "Photo updated on your profile." });
              stopCamera();
            } catch (error: any) {
              addNotification("Failed to save captured photo.", "error");
              toast.error("Capture Failed", { description: "Failed to save captured photo." });
            } finally {
              setIsUploading(false);
            }
          }
        }, 'image/png');
      }
    }
  };

  const videoRefCallback = (node: HTMLVideoElement | null) => {
    if (node) {
      videoRef.current = node;
      if (cameraStream) {
        node.srcObject = cameraStream;
        node.play().catch(err => console.error("Video play error:", err));
      }
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validation = validateFile(file, 'image', 2);
      if (!validation.isValid) {
        addNotification(validation.error || "Invalid file", "error");
        toast.error("Invalid File", { description: validation.error || "Please select a valid image file." });
        e.target.value = '';
        return;
      }
      
      setIsUploading(true);
      try {
        const storagePath = `users/${userProfile.uid}/avatar.png`;
        const { downloadUrl } = await uploadFile(file, storagePath);
        setAvatarUrl(downloadUrl);
        addNotification("Profile image updated successfully.", "success");
        toast.success("Avatar Uploaded", { description: "Profile picture updated successfully." });
      } catch (error: any) {
        addNotification("Failed to upload avatar.", "error");
        toast.error("Upload Failed", { description: "Could not upload profile picture." });
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validation = validateFile(file, 'image', 3);
      if (!validation.isValid) {
        addNotification(validation.error || "Invalid files. Please upload an image under 3MB.", "error");
        toast.error("Invalid File", { description: validation.error || "Please upload an image under 3MB." });
        e.target.value = '';
        return;
      }
      
      setIsUploadingBanner(true);
      try {
        const storagePath = `users/${userProfile.uid}/banner.png`;
        const { downloadUrl } = await uploadFile(file, storagePath);
        setBannerUrl(downloadUrl);
        addNotification("Profile banner updated successfully.", "success");
        toast.success("Banner Uploaded", { description: "Profile banner updated successfully." });
      } catch (error: any) {
        addNotification("Failed to upload banner.", "error");
        toast.error("Upload Failed", { description: "Could not upload banner image." });
      } finally {
        setIsUploadingBanner(false);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const updatedData = {
        name,
        username,
        bio,
        avatar: avatarUrl || userProfile.avatar || '',
        bannerUrl: bannerUrl || userProfile.bannerUrl || '',
        socials
      };

      const currentUser = auth.currentUser;
      if (currentUser && currentUser.uid === userProfile.uid) {
        const userRef = doc(db, 'users', currentUser.uid);
        await updateDoc(userRef, cleanUpdateData(updatedData));
        await refreshProfile();
      }

      addNotification("Profile updated successfully.", "success");
      toast.success("Profile Saved", { description: "Your changes have been saved." });
      navigate('/profile');
    } catch (error) {
      toast.error("Update Failed", { description: "Could not save profile changes." });
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-white pb-24">
      <PageHeader title="Edit Profile" showBack={false} />
      <div className="w-full max-w-full px-3 sm:px-6 pt-2 space-y-6">

        <form onSubmit={handleSave} className="space-y-6 bg-transparent backdrop-blur-none p-0 sm:p-2 rounded-none border-0 shadow-none">
          
          {/* Immersive Banner + Overlapping Avatar Upload Widget */}
          <div className="relative w-full rounded-2xl overflow-hidden bg-transparent">
            {/* Banner Preview Area */}
            <div className="relative h-28 sm:h-36 w-full overflow-hidden bg-transparent rounded-2xl border border-white/10">
              <img 
                src={bannerUrl || getPlaceholderImage(`banner-${userProfile.uid}`, 1200, 400)} 
                alt="Profile Banner" 
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = getPlaceholderImage(`banner-${userProfile.uid}`, 1200, 400);
                }}
                className="w-full h-full object-cover opacity-90"
              />
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                disabled={isUploadingBanner}
                className="min-w-[44px] min-h-[44px] absolute top-3 right-3 flex items-center justify-center bg-black/50 rounded-full text-white hover:bg-black/70 transition-all z-20 cursor-pointer border-none"
                title="Change Banner"
                aria-label="Change Banner"
              >
                {isUploadingBanner ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              </button>
              <input type="file" ref={bannerInputRef} onChange={handleBannerUpload} className="hidden" accept={ALLOWED_IMAGE_TYPES.join(',')} />
            </div>

            {/* Avatar overlapping banner bottom-left */}
            <div className="px-4 pb-4 -mt-10 sm:-mt-12 flex items-end gap-3 sm:gap-4 relative z-30">
              <div className="relative group w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-transparent shadow-none border border-white/10">
                <img 
                  src={avatarUrl || getPlaceholderImage(`user-${userProfile.uid}`, 200, 200)} 
                  alt="Avatar" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = getPlaceholderImage(`user-${userProfile.uid}`, 200, 200);
                  }}
                  className="w-full h-full object-cover" 
                />
                <button 
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  aria-label="Upload Avatar"
                  className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer border-none"
                >
                  {isUploading ? <Loader2 className="h-4 w-4 text-white animate-spin" /> : <Camera className="text-white h-4 w-4" />}
                </button>
                <input type="file" ref={fileInputRef} onChange={handleAvatarUpload} className="hidden" accept={ALLOWED_IMAGE_TYPES.join(',')} />
              </div>
              
              <div className="mb-1 sm:mb-2 text-left flex flex-col gap-1.5">
                <h4 className="text-[10px] font-black uppercase tracking-widest text-white">Visual Identity</h4>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="min-h-[36px] px-3 text-[10px] font-bold uppercase tracking-wider bg-zinc-800/80 hover:bg-zinc-700 text-white rounded-lg flex items-center gap-1.5 border-none shadow-none cursor-pointer"
                  >
                    <Upload className="h-3 w-3 text-[#00A3FF]" /> Upload File
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={startCamera}
                    disabled={isUploading}
                    className="min-h-[36px] px-3 text-[10px] font-bold uppercase tracking-wider bg-zinc-800/80 hover:bg-zinc-700 text-white rounded-lg flex items-center gap-1.5 border-none shadow-none cursor-pointer"
                  >
                    <Camera className="h-3 w-3 text-[#00A3FF]" /> Take Photo
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Display Name</Label>
              <Input 
                type="text" 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                required
                className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl px-4 py-2.5 min-h-[44px] text-xs font-bold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                placeholder="Your display name"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Username</Label>
              <Input 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)} 
                required
                className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl px-4 py-2.5 min-h-[44px] text-xs font-bold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                placeholder="@username"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Biography</Label>
              <Textarea 
                value={bio} 
                onChange={(e) => setBio(e.target.value)} 
                rows={3} 
                className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl px-4 py-2.5 text-xs font-medium text-white resize-none focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                placeholder="Tell the community about your frequencies..."
              />
            </div>
            
            {/* Social media connections */}
            <div className="pt-3">
              <Label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2.5">Connection Channels</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[9px] font-black uppercase tracking-widest text-zinc-500">X</span>
                  <Input 
                    placeholder="X / Twitter Handle" 
                    value={socials.x || ''} 
                    onChange={(e) => setSocials({...socials, x: e.target.value})} 
                    className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl pl-8 min-h-[44px] text-xs font-semibold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[9px] font-black uppercase tracking-widest text-zinc-500 font-display">IG</span>
                  <Input 
                    placeholder="Instagram Username" 
                    value={socials.instagram || ''} 
                    onChange={(e) => setSocials({...socials, instagram: e.target.value})} 
                    className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl pl-10 min-h-[44px] text-xs font-semibold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[9px] font-black uppercase tracking-widest text-zinc-500">WEB</span>
                  <Input 
                    placeholder="Website address" 
                    value={socials.website || ''} 
                    onChange={(e) => setSocials({...socials, website: e.target.value})} 
                    className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl pl-12 min-h-[44px] text-xs font-semibold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[9px] font-black uppercase tracking-widest text-zinc-500">TG</span>
                  <Input 
                    placeholder="Telegram Handle" 
                    value={socials.telegram || ''} 
                    onChange={(e) => setSocials({...socials, telegram: e.target.value})} 
                    className="bg-white/[0.05] focus:bg-white/[0.08] border-none rounded-xl pl-10 min-h-[44px] text-xs font-semibold text-white focus-visible:ring-1 focus-visible:ring-[#00A3FF]" 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons: Compact & Mobile-Focused */}
          <div className="flex gap-3 pt-3">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={() => navigate('/profile')} 
              className="flex-1 rounded-xl uppercase tracking-widest font-black text-[10px] h-11 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 border-none cursor-pointer"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1 rounded-xl bg-[#00A3FF] hover:bg-[#24B8FF] text-white uppercase tracking-widest font-black text-[10px] h-11 border-none cursor-pointer"
            >
              Save Profile
            </Button>
          </div>
        </form>
      </div>

      {isCameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="relative w-full max-w-sm rounded-2xl bg-zinc-900 p-6 flex flex-col items-center space-y-4 shadow-2xl border-none">
            <div className="w-full flex justify-between items-center text-left">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-white">Camera Capture</h3>
                <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">Capture portrait avatar directly</p>
              </div>
              <Button
                type="button"
                onClick={stopCamera}
                variant="ghost"
                className="text-zinc-300 hover:text-white text-[9px] uppercase tracking-widest font-black min-h-[36px] px-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg border-none shadow-none cursor-pointer"
              >
                Cancel
              </Button>
            </div>

            <div className="relative w-full aspect-square rounded-2xl bg-black overflow-hidden flex items-center justify-center">
              {cameraError ? (
                <div className="text-center p-4 text-[10px] font-bold text-red-500 uppercase tracking-widest leading-relaxed">
                  {cameraError}
                </div>
              ) : (
                <>
                  <video
                    ref={videoRefCallback}
                    className="w-full h-full object-cover"
                    autoPlay
                    playsInline
                    muted
                  />
                  <div className="absolute inset-4 rounded-full bg-transparent pointer-events-none" />
                </>
              )}
            </div>

            <canvas ref={canvasRef} className="hidden" />

            {!cameraError && (
              <Button
                type="button"
                onClick={capturePhoto}
                disabled={isUploading}
                className="w-full rounded-xl bg-[#00A3FF] hover:bg-[#24B8FF] text-white uppercase tracking-widest font-black text-[10px] h-11 border-none cursor-pointer"
              >
                {isUploading ? (
                  <span className="flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin text-white" /> Saving Portrait...</span>
                ) : (
                  "Capture Snapshot"
                )}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default EditProfile;
