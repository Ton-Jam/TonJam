import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Rocket, Image as ImageIcon, Link as LinkIcon, Music, Gem, Coins } from 'lucide-react';
import { useAudio } from '@/contexts/AudioContext';
import { sanitizeCampaignDestinationUrl, submitArtistCampaignRequest } from '@/services/campaignService';
import type { CampaignType } from '@/types';
import { toast } from 'sonner';

interface SponsorshipSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SponsorshipSubmissionModal: React.FC<SponsorshipSubmissionModalProps> = ({ isOpen, onClose }) => {
  const { userProfile } = useAudio();
  const [type, setType] = useState<CampaignType>('track');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [advertiserName, setAdvertiserName] = useState(userProfile?.name || '');
  const [bannerUrl, setBannerUrl] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('/marketplace');
  const [ctaLabel, setCtaLabel] = useState('Listen Now');
  const [paymentAmount, setPaymentAmount] = useState('10');
  const [durationDays, setDurationDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !bannerUrl.trim()) {
      toast.error('Please enter a campaign title and banner image URL.');
      return;
    }
    const destCheck = sanitizeCampaignDestinationUrl(destinationUrl);
    if (!destCheck.isValid) {
      toast.error(destCheck.error || 'Enter a valid destination URL.');
      return;
    }

    const startAt = new Date().toISOString();
    const endAt = new Date(Date.now() + durationDays * 86_400_000).toISOString();

    setIsSubmitting(true);
    try {
      await submitArtistCampaignRequest({
        title: title.trim(),
        description: description.trim(),
        advertiserName: (advertiserName.trim() || userProfile?.name || 'TonJam Creator'),
        ctaLabel: ctaLabel.trim() || 'Learn More',
        badgeLabel: 'SPONSORED',
        type,
        bannerUrl: bannerUrl.trim(),
        destinationUrl: destCheck.normalizedUrl,
        placement: 'home_carousel',
        priority: 10,
        startAt,
        endAt,
        paymentRequired: true,
        paymentAmount,
        paymentCurrency: 'GRAM',
      });
      toast.success('Campaign submitted for editorial review. Payment verification follows approval.');
      setTitle('');
      setDescription('');
      setBannerUrl('');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit campaign request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] bg-[#121620] border-0 shadow-2xl rounded-2xl p-0 overflow-hidden">
        <div className="relative p-6 space-y-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00B4D8]/15 flex items-center justify-center">
                <Rocket className="w-5 h-5 text-[#00B4D8]" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-white">
                  Submit Sponsored Campaign
                </DialogTitle>
                <DialogDescription className="text-xs text-white/55">
                  Campaigns enter review first. Payment is verified separately before going live.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'track' as const, label: 'Track', icon: Music },
                { id: 'nft' as const, label: 'NFT', icon: Gem },
                { id: 'announcement' as const, label: 'News', icon: Rocket },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl transition-colors ${
                    type === item.id
                      ? 'bg-[#00B4D8] text-[#080D1A]'
                      : 'bg-[#080D1A] text-white/60 hover:text-white'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="text-[11px] font-bold uppercase">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Campaign headline"
                className="w-full bg-[#080D1A] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
                required
              />
              <input
                type="text"
                value={advertiserName}
                onChange={(e) => setAdvertiserName(e.target.value)}
                placeholder="Artist or partner name"
                className="w-full bg-[#080D1A] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
                required
              />
            </div>

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short banner description..."
              className="w-full bg-[#080D1A] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none resize-none"
            />

            <div className="relative">
              <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
              <input
                type="url"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder="Landscape banner image HTTPS URL"
                className="w-full bg-[#080D1A] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative sm:col-span-2">
                <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                <input
                  type="text"
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  placeholder="/track/... or https://..."
                  className="w-full bg-[#080D1A] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
                  required
                />
              </div>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="CTA label"
                className="w-full bg-[#080D1A] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-white/60">Budget (GRAM)</label>
                <div className="relative">
                  <Coins className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                  <input
                    type="number"
                    min="1"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full bg-[#080D1A] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white tabular-nums outline-none"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-white/60">Duration</label>
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(parseInt(e.target.value, 10) || 7)}
                  className="w-full bg-[#080D1A] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                >
                  <option value={7}>7 Days</option>
                  <option value={14}>14 Days</option>
                  <option value={30}>30 Days</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 bg-[#00B4D8] text-[#080D1A] font-bold text-xs uppercase tracking-wider rounded-xl hover:brightness-110 disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting...' : 'Submit for Review'}
            </button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SponsorshipSubmissionModal;
