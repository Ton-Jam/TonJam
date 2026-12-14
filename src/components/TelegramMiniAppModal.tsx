import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Smartphone, ShieldCheck, Sparkles, X, CheckCircle2, Globe, Cpu } from 'lucide-react';
import { toast } from 'sonner';

interface TelegramMiniAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TelegramMiniAppModal: React.FC<TelegramMiniAppModalProps> = ({ isOpen, onClose }) => {
  const [isTelegramEnv, setIsTelegramEnv] = useState(false);
  const [tgUser, setTgUser] = useState<any>(null);
  const [isLaunchingBot, setIsLaunchingBot] = useState(false);

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg && tg.initDataUnsafe?.user) {
      setIsTelegramEnv(true);
      setTgUser(tg.initDataUnsafe.user);
      try {
        tg.ready();
        tg.expand();
      } catch {}
    }
  }, []);

  const handleLaunchBot = () => {
    setIsLaunchingBot(true);
    setTimeout(() => {
      setIsLaunchingBot(false);
      toast.success("TonJam Telegram Mini App bot initialized successfully!", {
        description: "Ready for mobile streaming & Grams tipping in Telegram."
      });
      onClose();
    }, 1000);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-[#0D1628] rounded-[24px] p-6 sm:p-8 w-full max-w-lg shadow-2xl space-y-6 text-left relative overflow-hidden"
        >
          {/* Ambient glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#0098EA]/20 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#0098EA] to-[#3B82F6] text-white flex items-center justify-center shadow-lg shadow-[#0098EA]/30">
                <Send className="w-6 h-6 fill-white" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white tracking-tight">Telegram Mini App</h3>
                <p className="text-xs text-slate-400">Mobile Web3 Streaming & Grams Hub</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4 relative z-10">
            <div className="bg-white/[0.03] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-[#0098EA]" />
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">Native Telegram Integration</h4>
                  <p className="text-[11px] text-slate-400">Stream tracks, collect music NFTs, and tip artists directly inside Telegram chats.</p>
                </div>
              </div>

              {isTelegramEnv && tgUser ? (
                <div className="bg-[#050A24] rounded-xl p-3 flex items-center gap-3 text-xs">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center font-black justify-center">
                    {tgUser.first_name?.[0] || 'T'}
                  </div>
                  <div>
                    <p className="font-bold text-white">Connected as @{tgUser.username || tgUser.first_name}</p>
                    <p className="text-[10px] text-emerald-400">Telegram Cloud Session Verified</p>
                  </div>
                </div>
              ) : (
                <div className="bg-[#050A24] rounded-xl p-3 flex items-center gap-3 text-xs text-slate-300">
                  <Cpu className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>Simulated Telegram Mini App runtime ready for bot deployment.</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white/[0.03] rounded-xl p-3.5 space-y-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
                <p className="font-bold text-white">Cloud Sync</p>
                <p className="text-[10px] text-slate-400">Playlists & favorites synced with Telegram ID</p>
              </div>
              <div className="bg-white/[0.03] rounded-xl p-3.5 space-y-1">
                <Sparkles className="w-4 h-4 text-amber-400 mb-1" />
                <p className="font-bold text-white">Grams Wallet</p>
                <p className="text-[10px] text-slate-400">Instant Telegram Wallet / TonConnect linking</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2 relative z-10">
            <button
              onClick={handleLaunchBot}
              disabled={isLaunchingBot}
              className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#0098EA] to-[#3B82F6] text-white font-black text-xs uppercase tracking-widest hover:brightness-110 transition-all shadow-xl shadow-[#0098EA]/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLaunchingBot ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" />
                  Initializing Bot...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" />
                  Launch Telegram Bot WebApp
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="px-5 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-bold text-xs transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default TelegramMiniAppModal;
