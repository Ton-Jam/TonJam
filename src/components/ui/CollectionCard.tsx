import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { VerifiedBadge } from "./VerifiedBadge";
import { colors, typography } from "@/design";
import { getPlaceholderImage } from "@/lib/utils";

interface CollectionCardProps {
  id?: string;
  name?: string;
  creator?: string;
  floorPrice?: string;
  itemCount?: number;
  image?: string;
  isVerified?: boolean;
  onClick?: () => void;
}

export function CollectionCard({
  id = "",
  name = "Collection",
  creator = "Creator",
  floorPrice = "0 GRAM",
  itemCount = 0,
  image = getPlaceholderImage("album"),
  isVerified = false,
  onClick,
}: CollectionCardProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate(`/collections/${id}`);
    }
  };

  return (
    <div
      onClick={handleClick}
      className="group relative overflow-hidden cursor-pointer transition-all duration-300 hover:scale-[1.01] shadow-lg shadow-black/30 border-0"
      style={{
        backgroundColor: colors.dark.surface,
        borderRadius: "10px",
        fontFamily: typography.fontFamily.primary,
      }}
    >
      <div className="aspect-square w-full overflow-hidden relative rounded-[10px] border border-white/10 group-hover:border-white/20 transition-colors">
        <img
          src={image}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-2.5 right-2.5 bg-black/75 px-2 py-0.5 rounded-[4px] text-[8px] font-mono font-black uppercase tracking-widest text-white">
          {itemCount} Assets
        </div>
      </div>

      <div className="p-3.5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-1 mb-0.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-white truncate">
              {name}
            </h3>
            {isVerified && <VerifiedBadge size="sm" />}
          </div>
          <p className="text-[10px] font-medium text-slate-400 truncate">
            by {creator}
          </p>
        </div>

        <div className="flex items-center justify-between mt-3 pt-2">
          <div>
            <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block">
              Floor Price
            </span>
            <span className="text-xs font-black font-mono text-cyan-400">
              {floorPrice}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
        </div>
      </div>
    </div>
  );
}
