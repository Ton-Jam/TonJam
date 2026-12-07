import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { NFTItem } from '@/types';
import { resolveEndedAuctions } from '@/services/auctionService';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

interface AuctionCountdownTimerProps {
  nft: NFTItem;
  variant?: 'default' | 'compact' | 'badge' | 'mini';
  className?: string;
  onEnded?: () => void;
}

export const AuctionCountdownTimer: React.FC<AuctionCountdownTimerProps> = ({
  nft,
  variant = 'default',
  className = '',
  onEnded
}) => {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isEnded: boolean;
  }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isEnded: false,
  });

  const [isEndingSoon, setIsEndingSoon] = useState(false);
  const [isFinalMinute, setIsFinalMinute] = useState(false);
  const hasTriggeredResolveRef = React.useRef(false);
  const hasAlertedFinalMinuteRef = React.useRef(false);

  // Extract from metadata if not directly available
  const endTimeValue = React.useMemo(() => {
    if (nft.auctionEndTime) return nft.auctionEndTime;
    if (nft.auctionEndDate) return nft.auctionEndDate;
    if ((nft as any).auctionEndsAt) return (nft as any).auctionEndsAt;
    if ((nft as any).endsAt) return (nft as any).endsAt;

    // Check traits or attributes
    const metadataList = [...(nft.traits || []), ...(nft.attributes || [])];
    const expirationKeys = [
      'expiration', 'auction end', 'end time', 'expires', 'endtime', 
      'auction end time', 'auction_end', 'auction_end_time', 'expiry', 'expiration_time'
    ];

    for (const trait of metadataList) {
      if (trait?.trait_type && expirationKeys.includes(trait.trait_type.toLowerCase())) {
        return trait.value;
      }
    }
    return null;
  }, [nft]);

  useEffect(() => {
    hasTriggeredResolveRef.current = false;
    hasAlertedFinalMinuteRef.current = false;

    if (!endTimeValue) {
      setTimeLeft(prev => ({ ...prev, isEnded: true }));
      return;
    }

    const calculateTime = () => {
      const endTime = new Date(endTimeValue).getTime();
      const now = Date.now();
      const difference = endTime - now;

      if (isNaN(endTime) || difference <= 0) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          isEnded: true,
        });
        setIsEndingSoon(false);
        setIsFinalMinute(false);
        return true; // ended
      }

      // Ending soon if less than 1 hour remains
      setIsEndingSoon(difference < 3600000);
      const finalMinute = difference < 60000;
      setIsFinalMinute(finalMinute);

      if (finalMinute && !hasAlertedFinalMinuteRef.current && typeof window !== 'undefined') {
        hasAlertedFinalMinuteRef.current = true;
        window.dispatchEvent(
          new CustomEvent('tonjam:auction-ending-soon', {
            detail: { nftId: nft.id, title: nft.title, secondsRemaining: Math.ceil(difference / 1000) },
          })
        );
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({
        days,
        hours,
        minutes,
        seconds,
        isEnded: false,
      });
      return false;
    };

    const triggerResolution = () => {
      if (hasTriggeredResolveRef.current) return;
      hasTriggeredResolveRef.current = true;
      resolveEndedAuctions().then(() => {
        if (onEnded) onEnded();
      });
    };

    const hasEndedInitially = calculateTime();
    if (hasEndedInitially) {
      triggerResolution();
      return;
    }

    const interval = setInterval(() => {
      const ended = calculateTime();
      if (ended) {
        clearInterval(interval);
        triggerResolution();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [endTimeValue, onEnded, nft.id, nft.title]);

  if (timeLeft.isEnded) {
    return (
      <span className={cn("text-[10px] font-bold text-red-500 uppercase tracking-wider font-mono", className)}>
        Auction Ended
      </span>
    );
  }

  const formattedHours = timeLeft.hours.toString().padStart(2, '0');
  const formattedMinutes = timeLeft.minutes.toString().padStart(2, '0');
  const formattedSeconds = timeLeft.seconds.toString().padStart(2, '0');

  if (variant === 'mini') {
    return (
      <motion.span
        animate={isFinalMinute ? { color: ["#FFFFFF", "#00B4D8", "#FFFFFF"] } : {}}
        transition={isFinalMinute ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : {}}
        className={cn(
          "font-mono text-[10px] tracking-tight tabular-nums font-semibold",
          !isFinalMinute && (isEndingSoon ? "text-red-500 animate-pulse" : "text-amber-500")
        )}
      >
        {timeLeft.days > 0 ? `${timeLeft.days}d ` : ''}
        {formattedHours}:{formattedMinutes}:{formattedSeconds}
      </motion.span>
    );
  }

  if (variant === 'badge') {
    return (
      <motion.div
        animate={isFinalMinute ? { borderColor: ["rgba(255,255,255,0.2)", "rgba(0,180,216,0.2)", "rgba(255,255,255,0.2)"], backgroundColor: ["rgba(255,255,255,0.1)", "rgba(0,180,216,0.1)", "rgba(255,255,255,0.1)"] } : {}}
        transition={isFinalMinute ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : {}}
        className={cn(
          "flex items-center gap-1.5 px-2 py-0.5 rounded-full select-none font-mono text-[9px] font-bold tracking-wider",
          !isFinalMinute && (isEndingSoon 
            ? "bg-red-500/10 text-red-500 animate-pulse border border-red-500/20" 
            : "bg-amber-500/10 text-amber-500 border border-amber-500/20"),
          className
        )}
      >
        <Clock className={cn("w-3 h-3 animate-spin", isFinalMinute && "text-[#00B4D8]")} style={{ animationDuration: isEndingSoon ? '4s' : '10s' }} />
        <motion.span
          animate={isFinalMinute ? { color: ["#FFFFFF", "#00B4D8", "#FFFFFF"] } : {}}
          transition={isFinalMinute ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : {}}
          className="tabular-nums"
        >
          {timeLeft.days > 0 ? `${timeLeft.days}d ` : ''}
          {formattedHours}:{formattedMinutes}:{formattedSeconds}
        </motion.span>
      </motion.div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={cn("flex flex-col text-right", className)}>
        <span className="text-[7px] sm:text-[8px] font-bold text-muted-foreground uppercase tracking-widest block mb-0.5">
          TIME REMAINING
        </span>
        <motion.span
          animate={isFinalMinute ? { color: ["#FFFFFF", "#00B4D8", "#FFFFFF"] } : {}}
          transition={isFinalMinute ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : {}}
          className={cn(
            "text-[10px] sm:text-[12px] font-black uppercase tracking-wider font-mono transition-all duration-300 tabular-nums",
            !isFinalMinute && (isEndingSoon 
              ? "text-red-500 animate-pulse drop-shadow-[0_0_8px_rgba(239,68,68,0.4)]" 
              : "text-amber-500")
          )}
        >
          {timeLeft.days > 0 ? `${timeLeft.days}D ` : ''}
          {formattedHours}H {formattedMinutes}M {formattedSeconds}S
        </motion.span>
      </div>
    );
  }

  // Default block style (usually inside dedicated cards etc.)
  return (
    <div className={cn(
      "flex items-center justify-between p-3 rounded-xl bg-[#0a113a]/40 dark:bg-black/20 backdrop-blur-md",
      isEndingSoon && "shadow-[0_0_15px_rgba(239,68,68,0.1)]",
      className
    )}>
      <div className="flex items-center gap-2">
        <div className={cn(
          "w-2 h-2 rounded-full",
          isFinalMinute ? "bg-[#00B4D8] animate-pulse" : (isEndingSoon ? "bg-red-500 animate-ping" : "bg-green-500 animate-pulse")
        )} />
        <span className="text-[9px] font-black text-foreground uppercase tracking-widest">
          {isFinalMinute ? "Final Minute" : "Active Auction"}
        </span>
      </div>
      <div className="text-right">
        <span className="text-[7px] font-bold text-muted-foreground uppercase tracking-widest block mb-0.5">
          Time Remaining
        </span>
        <motion.span
          animate={isFinalMinute ? { color: ["#FFFFFF", "#00B4D8", "#FFFFFF"] } : {}}
          transition={isFinalMinute ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : {}}
          className={cn(
            "text-[12px] font-black font-mono tracking-wider transition-colors duration-300 tabular-nums",
            !isFinalMinute && (isEndingSoon ? "text-red-500 animate-pulse" : "text-amber-500")
          )}
        >
          {timeLeft.days > 0 ? `${timeLeft.days}D : ` : ''}
          {formattedHours}H : {formattedMinutes}M : {formattedSeconds}S
        </motion.span>
      </div>
    </div>
  );
};
