import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HardDrive, Cloud, ShieldCheck, Plus, CheckCircle2, ExternalLink, X, RefreshCw } from 'lucide-react';
import { pinAssetToDecentralizedStorage, fetchPinningRecords, PinningRecord } from '@/services/pinningService';
import { toast } from 'sonner';

interface DecentralizedPinningPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DecentralizedPinningPanel: React.FC<DecentralizedPinningPanelProps> = ({ isOpen, onClose }) => {
  const [records, setRecords] = useState<PinningRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPinning, setIsPinning] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [provider, setProvider] = useState<'IPFS' | 'Arweave' | 'TonStorage'>('IPFS');

  const loadRecords = async () => {
    setIsLoading(true);
    const data = await fetchPinningRecords();
    setRecords(data);
    setIsLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadRecords();
    }
  }, [isOpen]);

  const handlePinNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) {
      toast.error("Please enter a track or metadata title.");
      return;
    }
    setIsPinning(true);
    try {
      await pinAssetToDecentralizedStorage(titleInput.trim(), 'audio', Math.floor(Math.random() * 30000000) + 5000000, provider);
      setTitleInput('');
      await loadRecords();
    } catch {
      // Error toast is already displayed by pinningService
    } finally {
      setIsPinning(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-[#0D1628] rounded-[24px] p-6 sm:p-8 w-full max-w-2xl shadow-2xl space-y-6 text-left relative overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Ambient glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#00B4D8]/20 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between relative z-10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#00B4D8] to-[#229ED9] text-white flex items-center justify-center shadow-lg shadow-[#00B4D8]/30">
                <HardDrive className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white tracking-tight">Decentralized Storage Pinning</h3>
                <p className="text-xs text-slate-400">IPFS, Arweave & TonStorage Master Audio Nodes</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4 relative z-10 overflow-y-auto pr-1 flex-1 no-scrollbar">
            {/* Pin New Asset Form */}
            <form onSubmit={handlePinNew} className="bg-white/[0.03] rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-black text-white uppercase tracking-wider">Pin New Audio Master / Metadata</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Track title or album name..."
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="sm:col-span-2 bg-[#050A24] rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as any)}
                  className="bg-[#050A24] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="IPFS">IPFS (Pinata)</option>
                  <option value="Arweave">Arweave Permanent</option>
                  <option value="TonStorage">TonStorage Node</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={isPinning}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00B4D8] to-[#229ED9] text-white font-black text-xs uppercase tracking-wider hover:brightness-110 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isPinning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Pinning to Network...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Pin Audio Master On-Chain
                  </>
                )}
              </button>
            </form>

            {/* Existing Records List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-white uppercase tracking-wider">Pinned Network Records</h4>
                <button
                  onClick={loadRecords}
                  className="text-[10px] font-bold text-[#00B4D8] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {records.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white/[0.02] text-center text-xs text-slate-400">
                  No decentralized pinning records found yet. Pin your first master audio track above.
                </div>
              ) : (
                <div className="space-y-2">
                  {records.map((rec) => (
                    <div key={rec.id || rec.cid} className="bg-white/[0.03] rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white truncate">{rec.title}</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#00B4D8]/15 text-[#00B4D8] text-[9px] font-black uppercase tracking-wider">
                            {rec.provider}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono mt-1 truncate">CID: {rec.cid}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[10px] font-bold flex items-center gap-1 ${
                            rec.status === 'pinned'
                              ? 'text-emerald-400'
                              : rec.status === 'syncing'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {rec.status === 'pinned' ? 'Pinned' : rec.status === 'syncing' ? 'Pending' : 'Failed'}
                        </span>
                        {rec.gatewayUrl?.startsWith('https://') && (
                          <a
                            href={rec.gatewayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white"
                            title="View on Decentralized Gateway"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2 relative z-10 shrink-0">
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-bold text-xs transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default DecentralizedPinningPanel;
