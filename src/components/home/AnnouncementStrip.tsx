import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Megaphone, X, ChevronRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { subscribeLiveAnnouncements } from '@/services/announcementService';
import { sanitizeCampaignDestinationUrl } from '@/services/campaignService';
import type { Announcement } from '@/types';

const DISMISSED_KEY = 'tonjam_dismissed_announcements_v1';

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const AnnouncementStrip: React.FC = () => {
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed());

  useEffect(() => {
    const unsub = subscribeLiveAnnouncements(setAnnouncements);
    return () => unsub();
  }, []);

  const current = announcements.find((a) => !dismissed.includes(a.id));
  if (!current) return null;

  const handleDismiss = () => {
    const next = [...dismissed, current.id].slice(-20);
    setDismissed(next);
    try {
      sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleAction = () => {
    if (!current.destinationUrl) return;
    const check = sanitizeCampaignDestinationUrl(current.destinationUrl);
    if (!check.isValid) return;
    if (check.destinationType === 'external') {
      window.open(check.normalizedUrl, '_blank', 'noopener,noreferrer');
    } else {
      navigate(check.normalizedUrl);
    }
  };

  const severityTone =
    current.severity === 'warning'
      ? 'bg-amber-500/15 text-amber-200'
      : current.severity === 'important'
        ? 'bg-[#00B4D8]/15 text-[#7CE4F8]'
        : 'bg-[#121620] text-white';

  const icon =
    current.severity === 'warning' ? (
      <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
    ) : current.severity === 'important' ? (
      <CheckCircle2 className="h-4 w-4 text-[#00B4D8] shrink-0" />
    ) : (
      <Megaphone className="h-4 w-4 text-[#00B4D8] shrink-0" />
    );

  return (
    <div className="px-3 w-full">
      <div
        role="status"
        className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 ${severityTone}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {icon}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">{current.title}</p>
            <p className="text-[11px] opacity-75 truncate">{current.body}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {current.destinationUrl && (
            <button
              type="button"
              onClick={handleAction}
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#00B4D8]/20 px-2.5 py-1 text-[11px] font-semibold text-[#00B4D8] hover:bg-[#00B4D8]/30 cursor-pointer"
            >
              <span>{current.ctaLabel || 'View'}</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss announcement"
            className="rounded-lg p-1 text-white/50 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnnouncementStrip;
