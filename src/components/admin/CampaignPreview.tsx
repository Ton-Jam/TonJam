import React, { useState } from 'react';
import { Monitor, Smartphone, ExternalLink, Sparkles } from 'lucide-react';
import type { CampaignDestinationType } from '@/types';

export interface CampaignPreviewProps {
  title: string;
  description?: string;
  advertiserName?: string;
  ctaLabel?: string;
  badgeLabel?: string;
  bannerUrl?: string;
  destinationUrl?: string;
  destinationType?: CampaignDestinationType;
}

export const CampaignPreview: React.FC<CampaignPreviewProps> = ({
  title,
  description,
  advertiserName,
  ctaLabel = 'Learn More',
  badgeLabel = 'SPONSORED',
  bannerUrl,
  destinationUrl,
  destinationType = 'internal',
}) => {
  const [viewport, setViewport] = useState<'mobile' | 'desktop'>('desktop');
  const displayTitle = title.trim() || 'Campaign Headline';
  const displayDesc = description?.trim() || 'Preview how your sponsored landscape banner appears in the TonJam carousel.';
  const displayAdvertiser = advertiserName?.trim() || 'Partner Name';
  const displayCta = ctaLabel.trim() || 'Learn More';
  const displayBadge = (badgeLabel.trim() || 'SPONSORED').toUpperCase();

  return (
    <div className="rounded-2xl bg-[#121620] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#00B4D8]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Live Carousel Preview
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#080D1A] p-1">
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
              viewport === 'mobile'
                ? 'bg-[#00B4D8] text-[#080D1A]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Mobile
          </button>
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
              viewport === 'desktop'
                ? 'bg-[#00B4D8] text-[#080D1A]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop
          </button>
        </div>
      </div>

      <div className="flex justify-center rounded-xl bg-[#080D1A] p-3 overflow-x-clip">
        <div
          className={`relative w-full overflow-hidden rounded-2xl bg-[#182032] transition-all duration-300 ${
            viewport === 'mobile'
              ? 'max-w-[343px] aspect-[16/8]'
              : 'aspect-[21/8] min-h-[168px]'
          }`}
        >
          {bannerUrl ? (
            <img
              src={bannerUrl}
              alt={displayTitle}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#00B4D8]/25 via-[#182032] to-[#080D1A]" />
          )}

          <div className="absolute inset-0 bg-gradient-to-r from-[#080D1A]/90 via-[#080D1A]/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A]/80 via-transparent to-transparent" />

          <div className="relative flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-[#00B4D8]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00B4D8]">
                {displayBadge}
              </span>
              <span className="text-[10px] font-medium text-white/70 truncate">
                {displayAdvertiser}
              </span>
            </div>

            <div className="max-w-[78%] space-y-1.5">
              <h4
                className={`font-bold leading-tight text-white line-clamp-1 ${
                  viewport === 'mobile' ? 'text-sm' : 'text-lg'
                }`}
              >
                {displayTitle}
              </h4>
              <p
                className={`text-white/75 line-clamp-2 ${
                  viewport === 'mobile' ? 'text-[11px]' : 'text-xs'
                }`}
              >
                {displayDesc}
              </p>
              <div className="pt-1 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#00B4D8] px-3 py-1.5 text-[11px] font-semibold text-[#080D1A]">
                  {displayCta}
                  {destinationType === 'external' && <ExternalLink className="h-3 w-3" />}
                </span>
                {destinationUrl && (
                  <span className="hidden sm:inline truncate max-w-[180px] text-[10px] text-white/50">
                    {destinationUrl}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-white/50">
        {viewport === 'mobile'
          ? 'Mobile viewport (343px wide, 16:8 landscape).'
          : 'Desktop viewport (21:8 responsive landscape banner).'}
      </p>
    </div>
  );
};

export default CampaignPreview;
