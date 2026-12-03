import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Radio,
  Globe,
  Lock,
  Upload,
  Loader2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { uploadFile } from '@/services/storageService';
import { getPlaceholderImage } from '@/lib/utils';
import { toast } from 'sonner';

interface CreateJamSpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    description: string;
    visibility: 'public' | 'private';
    coverUrl?: string;
  }) => Promise<void> | void;
}

export const CreateJamSpaceModal: React.FC<CreateJamSpaceModalProps> = ({
  isOpen,
  onClose,
  onSubmit
}) => {
  const { user, userProfile } = useAuth();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [coverUrl, setCoverUrl] = useState('');
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Focus on mount and Escape key listener
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, WebP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    setIsUploadingCover(true);
    try {
      const uploadResult = await uploadFile(file, `jamspaces/covers/${Date.now()}_${file.name}`);
      setCoverUrl(uploadResult.downloadUrl);
      toast.success('Cover image added');
    } catch (err) {
      console.error('Failed to upload cover:', err);
      toast.error('Failed to process cover image');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setValidationError('JamSpace name is required');
      toast.error('Please enter a name for your JamSpace');
      nameInputRef.current?.focus();
      return;
    }

    if (trimmedName.length < 3) {
      setValidationError('JamSpace name must be at least 3 characters');
      toast.error('JamSpace name is too short');
      return;
    }

    setValidationError(null);
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: trimmedName,
        description: description.trim(),
        visibility,
        coverUrl: coverUrl || undefined
      });

      // Reset state
      setName('');
      setDescription('');
      setVisibility('public');
      setCoverUrl('');
      onClose();
    } catch (err: any) {
      console.error('Error creating JamSpace:', err);
      toast.error(err?.message || 'Failed to create JamSpace');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hostName = userProfile?.name || user?.displayName || userProfile?.username || 'You';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-jamspace-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 8 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-lg bg-[#0B172E] rounded-2xl overflow-hidden text-white flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="create-jamspace-title" className="text-base font-bold text-white tracking-tight">
                Create JamSpace
              </h2>
              <p className="text-xs text-[#94A3B8] truncate">
                Host a live interactive audio room for your community
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#94A3B8] hover:text-white hover:bg-[#102242] transition-colors focus-visible:outline-2 focus-visible:outline-[#00A3FF] disabled:opacity-50 border-0 bg-transparent cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body & Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 pb-5 pt-2 space-y-4 no-scrollbar">
          {/* JamSpace Name */}
          <div className="space-y-1.5 text-left">
            <label htmlFor="jamspace-name" className="block text-xs font-semibold text-slate-200">
              JamSpace Name <span className="text-rose-400">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="jamspace-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (validationError) setValidationError(null);
              }}
              maxLength={80}
              placeholder="e.g. Afrobeats Stems & Live Jam Session"
              disabled={isSubmitting}
              className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#102242] focus:bg-[#152B52] text-sm text-white placeholder:text-slate-400 outline-none transition-colors border-0 ${
                validationError
                  ? 'focus-visible:outline-2 focus-visible:outline-rose-500'
                  : 'focus-visible:outline-2 focus-visible:outline-[#00A3FF]'
              }`}
            />
            {validationError ? (
              <p className="text-xs text-rose-400 font-medium">{validationError}</p>
            ) : (
              <p className="text-[11px] text-[#94A3B8] tabular-nums text-right">{name.length}/80</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5 text-left">
            <label htmlFor="jamspace-description" className="block text-xs font-semibold text-slate-200">
              Description <span className="text-[#94A3B8] font-normal">(optional)</span>
            </label>
            <textarea
              id="jamspace-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
              placeholder="What will you be discussing, spinning, or performing?"
              disabled={isSubmitting}
              className="w-full px-4 py-3 rounded-xl bg-[#102242] focus:bg-[#152B52] text-sm text-white placeholder:text-slate-400 outline-none focus-visible:outline-2 focus-visible:outline-[#00A3FF] transition-colors resize-none border-0"
            />
            <p className="text-[11px] text-[#94A3B8] tabular-nums text-right">{description.length}/240</p>
          </div>

          {/* Visibility Selection */}
          <div className="space-y-1.5 text-left">
            <span className="block text-xs font-semibold text-slate-200">
              Room Visibility
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                aria-pressed={visibility === 'public'}
                className={`flex items-start gap-3 p-3.5 min-h-[56px] rounded-xl text-left transition-colors cursor-pointer border-0 ${
                  visibility === 'public'
                    ? 'bg-[#00A3FF]/18'
                    : 'bg-[#102242]/70 hover:bg-[#102242]'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    visibility === 'public' ? 'bg-[#00A3FF] text-white' : 'bg-[#060D1C]/60 text-[#94A3B8]'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">Public</span>
                  <span className="text-[11px] text-[#94A3B8] block leading-tight mt-0.5">
                    Open to all listeners and community members
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVisibility('private')}
                aria-pressed={visibility === 'private'}
                className={`flex items-start gap-3 p-3.5 min-h-[56px] rounded-xl text-left transition-colors cursor-pointer border-0 ${
                  visibility === 'private'
                    ? 'bg-[#00A3FF]/18'
                    : 'bg-[#102242]/70 hover:bg-[#102242]'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    visibility === 'private' ? 'bg-[#00A3FF] text-white' : 'bg-[#060D1C]/60 text-[#94A3B8]'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">Private</span>
                  <span className="text-[11px] text-[#94A3B8] block leading-tight mt-0.5">
                    Invited listeners and direct link only
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Cover Image Upload (Optional) */}
          <div className="space-y-1.5 text-left">
            <span className="block text-xs font-semibold text-slate-200">
              Cover Image <span className="text-[#94A3B8] font-normal">(optional)</span>
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
              disabled={isUploadingCover || isSubmitting}
            />

            {coverUrl ? (
              <div className="relative rounded-xl overflow-hidden h-28 bg-[#102242] group">
                <img
                  src={coverUrl}
                  alt="JamSpace Cover Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[36px] px-3 text-xs font-semibold rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] text-white cursor-pointer border-0"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoverUrl('')}
                    className="min-h-[36px] px-3 text-xs font-semibold rounded-full bg-rose-600 hover:bg-rose-500 text-white cursor-pointer border-0"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingCover || isSubmitting}
                className="w-full min-h-[56px] flex items-center justify-center gap-2 py-4 px-4 rounded-xl bg-[#102242]/70 hover:bg-[#102242] text-[#94A3B8] hover:text-white transition-colors cursor-pointer border-0"
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#00A3FF]" />
                    <span className="text-xs font-medium">Uploading cover...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-[#00A3FF]" />
                    <span className="text-xs font-medium">Upload custom artwork (PNG, JPG)</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Host Info Box */}
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#102242]/60 text-left">
            <img
              src={userProfile?.avatar || user?.photoURL || getPlaceholderImage(`host-${user?.uid || 'user'}`)}
              alt={hostName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover bg-[#060D1C] shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = getPlaceholderImage('artist');
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{hostName}</p>
              <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                Host · Launches live immediately upon creation
              </p>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-[#102242] hover:bg-[#152B52] text-xs sm:text-sm font-bold text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-[#00A3FF] cursor-pointer disabled:opacity-50 border-0"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] active:scale-[0.98] text-xs sm:text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border-0"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Launching Space...</span>
                </>
              ) : (
                <>
                  <Radio className="w-4 h-4" />
                  <span>Go Live Now</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default CreateJamSpaceModal;

