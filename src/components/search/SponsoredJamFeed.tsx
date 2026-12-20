import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Megaphone, ExternalLink, ChevronRight } from "lucide-react";
import { getPlaceholderImage } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import {
  sanitizeCampaignDestinationUrl,
  subscribeActiveCampaigns,
  trackCampaignEvent,
} from "@/services/campaignService";
import type { SponsoredCampaign } from "@/types";

export const SponsoredJamFeed: React.FC = () => {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<SponsoredCampaign[]>([]);

  useEffect(() => {
    const unsub = subscribeActiveCampaigns("discover_feed", setCampaigns);
    return () => unsub();
  }, []);

  useEffect(() => {
    campaigns.forEach((c) => {
      trackCampaignEvent(c.id, "impression", "discover_feed");
    });
  }, [campaigns]);

  if (campaigns.length === 0) {
    return null;
  }

  const handleClick = (campaign: SponsoredCampaign) => {
    const check = sanitizeCampaignDestinationUrl(campaign.destinationUrl || "");
    if (!check.isValid) return;
    trackCampaignEvent(campaign.id, "click", "discover_feed");
    if (check.destinationType === "external") {
      window.open(check.normalizedUrl, "_blank", "noopener,noreferrer");
    } else {
      navigate(check.normalizedUrl);
    }
  };

  return (
    <div className="space-y-3 overflow-x-clip">
      <div className="flex items-center justify-between px-1">
        <div className="space-y-0.5">
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-widest flex items-center gap-1.5">
            <Megaphone className="w-3 h-3 text-[#00B4D8]" /> Sponsored
          </span>
          <h3 className="text-sm font-bold text-white">Sponsored Jam Feed</h3>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 px-1">
        {campaigns.map((item) => (
          <motion.div
            key={item.id}
            whileHover={{ y: -2 }}
            onClick={() => handleClick(item)}
            className="w-72 shrink-0 bg-[#121620] rounded-2xl overflow-hidden group cursor-pointer"
          >
            <div className="relative aspect-[16/7] w-full overflow-hidden">
              <img
                src={item.bannerUrl || getPlaceholderImage(item.title)}
                alt={item.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121620] to-transparent opacity-80" />
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white truncate group-hover:text-[#00B4D8] transition-colors">
                  {item.title}
                </h4>
                <p className="text-[10px] text-white/55 truncate">
                  {item.advertiserName}
                </p>
              </div>
              <div className="text-[#00B4D8] shrink-0">
                {item.destinationType === "external" ? (
                  <ExternalLink className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
