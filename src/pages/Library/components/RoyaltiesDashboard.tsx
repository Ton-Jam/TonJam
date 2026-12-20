import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  Coins,
  Music,
  Gem,
  Wallet,
  Sparkles,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import * as RechartsPrimitive from 'recharts';
import confetti from 'canvas-confetti';
import { useToast } from '@/components/layout/ToastProvider';
import { RoyaltiesSkeleton } from './Skeletons';
import { useAuth } from '@/contexts/AuthContext';
import { useTonAddress } from '@tonconnect/ui-react';
import { db } from '@/lib/firebase';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { authFetch } from '@/lib/apiClient';
import { getActiveTonNetwork, getTonConfig } from '@/lib/tonConfig';

const { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } = RechartsPrimitive as any;

const ResponsiveContainerRC = ResponsiveContainer as any;
const BarChartRC = BarChart as any;
const BarRC = Bar as any;
const XAxisRC = XAxis as any;
const YAxisRC = YAxis as any;
const TooltipRC = Tooltip as any;
const LegendRC = Legend as any;

interface RoyaltyLedgerEntry {
  id: string;
  type: string;
  track: string;
  amount: number;
  token: string;
  date: string;
  isoDate: string;
  status: string;
  txHash?: string;
  category: 'stream' | 'nft' | 'claim';
}

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const RoyaltiesDashboard: React.FC = () => {
  const toast = useToast();
  const { user, userProfile } = useAuth();
  const connectedTonAddress = useTonAddress();

  const [isLoading, setIsLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [streamEarnings, setStreamEarnings] = useState(0);
  const [nftCommissions, setNftCommissions] = useState(0);
  const [claimedTotal, setClaimedTotal] = useState(0);
  const [pendingBalance, setPendingBalance] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month'>('week');
  const [transactions, setTransactions] = useState<RoyaltyLedgerEntry[]>([]);

  const payoutWallet = connectedTonAddress || userProfile?.walletAddress || '';

  const loadRoyaltiesLedger = useCallback(async () => {
    const uid = user?.uid || userProfile?.uid;
    if (!uid) {
      setStreamEarnings(0);
      setNftCommissions(0);
      setClaimedTotal(0);
      setPendingBalance(0);
      setTransactions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      // 1. Fetch creator royalty balance summary from Firestore
      try {
        const royaltySnap = await getDoc(doc(db, 'royalties', uid));
        if (royaltySnap.exists()) {
          const rData = royaltySnap.data() || {};
          setPendingBalance(Number(rData.unclaimedAmount || 0));
          setClaimedTotal(Number(rData.totalClaimed || 0));
          setStreamEarnings(Number(rData.streamEarnings || 0));
          setNftCommissions(Number(rData.nftEarnings || 0));
        } else {
          setPendingBalance(0);
          setClaimedTotal(0);
          setStreamEarnings(0);
          setNftCommissions(0);
        }
      } catch {
        // Leave zeroed when unprovisioned or offline
      }

      const ledgerEntries: RoyaltyLedgerEntry[] = [];
      const seenIds = new Set<string>();

      // 2. Fetch primary & secondary creator NFT royalty sales
      try {
        const salesQuery = query(
          collection(db, 'nftSales'),
          where('creatorId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(25)
        );
        const salesSnap = await getDocs(salesQuery);
        salesSnap.forEach((docSnap) => {
          const d = docSnap.data() || {};
          const royaltyAmt = Number(d.creatorRoyaltyTon ?? 0);
          if (royaltyAmt <= 0) return;
          const isoDate = String(d.createdAt || d.timestamp || '');
          seenIds.add(`sale-${docSnap.id}`);
          ledgerEntries.push({
            id: `sale-${docSnap.id}`,
            type: d.type === 'auction_settlement' ? 'Auction Royalty' : 'NFT Royalty Split',
            track: String(d.nftTitle || `NFT #${String(d.nftId || '').slice(0, 6)}`),
            amount: royaltyAmt,
            token: 'GRAM',
            date: isoDate ? new Date(isoDate).toLocaleDateString() : 'Settled',
            isoDate,
            status: String(d.status || 'confirmed'),
            txHash: d.txHash,
            category: 'nft',
          });
        });
      } catch {
        // Ignore offline/index pending gracefully
      }

      // 3. Fetch royalty payouts & settlements from transactions ledger
      try {
        const txQuery = query(
          collection(db, 'transactions'),
          where('participants', 'array-contains', uid),
          orderBy('timestamp', 'desc'),
          limit(30)
        );
        const txSnap = await getDocs(txQuery);
        txSnap.forEach((docSnap) => {
          const d = docSnap.data() || {};
          const txType = String(d.type || '');
          if (
            txType !== 'royalty_claim' &&
            txType !== 'streaming_royalty' &&
            txType !== 'auction_settlement' &&
            txType !== 'nft_sale'
          ) {
            return;
          }
          const amt = Number(d.artistShare ?? d.amount ?? 0);
          if (amt <= 0) return;
          const entryKey = `tx-${docSnap.id}`;
          if (seenIds.has(entryKey)) return;
          seenIds.add(entryKey);

          const isoDate = String(d.timestamp || d.createdAt || '');
          const category: RoyaltyLedgerEntry['category'] =
            txType === 'royalty_claim'
              ? 'claim'
              : txType === 'streaming_royalty'
              ? 'stream'
              : 'nft';

          ledgerEntries.push({
            id: entryKey,
            type:
              txType === 'royalty_claim'
                ? 'Payout Claimed'
                : txType === 'streaming_royalty'
                ? 'Stream Share'
                : 'NFT Secondary Split',
            track: String(d.trackTitle || 'On-Chain Settlement'),
            amount: amt,
            token: 'GRAM',
            date: isoDate ? new Date(isoDate).toLocaleDateString() : 'Settled',
            isoDate,
            status: String(d.status || 'settled'),
            txHash: d.txHash,
            category,
          });
        });
      } catch {
        // Ignore offline/query errors gracefully
      }

      ledgerEntries.sort(
        (a, b) => new Date(b.isoDate || 0).getTime() - new Date(a.isoDate || 0).getTime()
      );
      setTransactions(ledgerEntries);
    } finally {
      setIsLoading(false);
    }
  }, [user?.uid, userProfile?.uid]);

  useEffect(() => {
    loadRoyaltiesLedger();
  }, [loadRoyaltiesLedger]);

  // Aggregate real weekly & monthly chart series from ledgerEntries
  const chartData = useMemo(() => {
    if (selectedPeriod === 'week') {
      const orderedDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const map = new Map<string, { Streams: number; NFTSales: number }>();
      orderedDays.forEach((d) => map.set(d, { Streams: 0, NFTSales: 0 }));

      transactions.forEach((tx) => {
        if (tx.category === 'claim') return;
        const dt = tx.isoDate ? new Date(tx.isoDate) : null;
        if (!dt || isNaN(dt.getTime())) return;
        const dayName = WEEK_DAYS[dt.getDay()];
        const bucket = map.get(dayName);
        if (!bucket) return;
        if (tx.category === 'stream') bucket.Streams += tx.amount;
        else bucket.NFTSales += tx.amount;
      });

      return orderedDays.map((name) => {
        const b = map.get(name)!;
        return {
          name,
          Streams: Number(b.Streams.toFixed(3)),
          NFTSales: Number(b.NFTSales.toFixed(3)),
          Total: Number((b.Streams + b.NFTSales).toFixed(3)),
        };
      });
    }

    const monthBuckets = new Map<string, { Streams: number; NFTSales: number }>();
    const now = new Date();
    const recentMonths: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = MONTH_NAMES[mDate.getMonth()];
      recentMonths.push(label);
      monthBuckets.set(label, { Streams: 0, NFTSales: 0 });
    }

    transactions.forEach((tx) => {
      if (tx.category === 'claim') return;
      const dt = tx.isoDate ? new Date(tx.isoDate) : null;
      if (!dt || isNaN(dt.getTime())) return;
      const label = MONTH_NAMES[dt.getMonth()];
      const bucket = monthBuckets.get(label);
      if (!bucket) return;
      if (tx.category === 'stream') bucket.Streams += tx.amount;
      else bucket.NFTSales += tx.amount;
    });

    return recentMonths.map((name) => {
      const b = monthBuckets.get(name)!;
      return {
        name,
        Streams: Number(b.Streams.toFixed(3)),
        NFTSales: Number(b.NFTSales.toFixed(3)),
        Total: Number((b.Streams + b.NFTSales).toFixed(3)),
      };
    });
  }, [transactions, selectedPeriod]);

  const handleClaim = async () => {
    if (pendingBalance <= 0) {
      toast.info('Zero Balance', 'No pending royalties available to claim right now.');
      return;
    }

    const activeNetwork = getActiveTonNetwork();
    const activeConfig = getTonConfig(activeNetwork);

    if (!payoutWallet) {
      toast.error('Wallet Required', `Connect your ${activeConfig.network} wallet to claim royalties.`);
      return;
    }

    setIsClaiming(true);
    try {
      const res = await authFetch('/api/royalties/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientAddress: payoutWallet,
          network: activeNetwork,
          chainId: activeConfig.chainId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Royalty claim failed');
      }

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#00B4D8', '#0088CC', '#34D399'],
      });

      setPendingBalance(0);
      setClaimedTotal(Number(data.totalClaimed ?? claimedTotal + Number(data.claimedAmount || 0)));
      toast.success(
        'Royalties Claimed',
        `Settled ${Number(data.claimedAmount || 0).toFixed(3)} GRAM to your creator ledger.`
      );
      loadRoyaltiesLedger();
    } catch (err: any) {
      toast.error('Claim Failed', err?.message || 'Unable to claim royalties right now.');
    } finally {
      setIsClaiming(false);
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#091220] p-3 rounded-lg shadow-xl text-left border-none">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1.5">{label}</p>
          {payload.map((pld: any, index: number) => (
            <div key={index} className="flex items-center gap-3 text-[11px] font-mono tabular-nums py-0.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pld.color }} />
              <span className="text-slate-300">{pld.name}:</span>
              <span className="font-bold text-white">{Number(pld.value || 0).toFixed(3)} GRAM</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return <RoyaltiesSkeleton />;
  }

  return (
    <div className="space-y-8 text-left select-none">
      {/* 1. TOP METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Stream Royalties */}
        <div className="bg-[var(--tj-color-surface-default,#0D1628)] p-5 rounded-[var(--tj-radius-lg,10px)] flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-start">
            <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400">
              <Music className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
              Streams
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">Stream Royalties</span>
            <span className="text-2xl font-black font-mono tabular-nums text-white mt-1 block">
              {streamEarnings.toFixed(3)} <span className="text-xs text-blue-400 font-bold">GRAM</span>
            </span>
            <p className="text-[11px] text-slate-400 mt-1 leading-normal">Verified listener streaming revenue</p>
          </div>
        </div>

        {/* NFT Commissions */}
        <div className="bg-[var(--tj-color-surface-default,#0D1628)] p-5 rounded-[var(--tj-radius-lg,10px)] flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-start">
            <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400">
              <Gem className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-mono font-bold bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
              Resales
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">NFT Commissions</span>
            <span className="text-2xl font-black font-mono tabular-nums text-white mt-1 block">
              {nftCommissions.toFixed(3)} <span className="text-xs text-purple-400 font-bold">GRAM</span>
            </span>
            <p className="text-[11px] text-slate-400 mt-1 leading-normal">Primary & secondary creator royalty splits</p>
          </div>
        </div>

        {/* Claimed Total */}
        <div className="bg-[var(--tj-color-surface-default,#0D1628)] p-5 rounded-[var(--tj-radius-lg,10px)] flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-start">
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Wallet className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md uppercase tracking-wider">
              Claimed
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">Total Settled</span>
            <span className="text-2xl font-black font-mono tabular-nums text-emerald-400 mt-1 block">
              {claimedTotal.toFixed(3)} <span className="text-xs text-emerald-500 font-bold">GRAM</span>
            </span>
            <p className="text-[11px] text-slate-400 mt-1 leading-normal">Disbursed to your creator payout wallet</p>
          </div>
        </div>

        {/* Pending Claim Card */}
        <div className="bg-gradient-to-br from-[#0F1E3B] to-[#091220] p-5 rounded-[var(--tj-radius-lg,10px)] flex flex-col justify-between space-y-4 relative overflow-hidden">
          <div className="flex justify-between items-start relative z-10">
            <span className="text-[10px] font-bold bg-amber-500/10 text-amber-400 px-2.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Pending Sync
            </span>
            <span className="text-[10px] font-mono text-slate-400">Testnet (-3)</span>
          </div>
          <div className="relative z-10">
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">Pending Balance</span>
            <span className="text-3xl font-black font-mono tabular-nums text-amber-400 mt-1 block">
              {pendingBalance.toFixed(3)} <span className="text-sm font-bold text-amber-500">GRAM</span>
            </span>

            <button
              type="button"
              onClick={handleClaim}
              disabled={isClaiming || pendingBalance <= 0}
              className={`w-full min-h-[44px] mt-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer border-0 flex items-center justify-center gap-2 ${
                pendingBalance > 0
                  ? 'bg-[#00B4D8] hover:bg-[#21C2E8] text-[#04101D] active:scale-95'
                  : 'bg-[#111F36] text-slate-500 cursor-not-allowed'
              }`}
            >
              {isClaiming ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Claiming...</span>
                </>
              ) : (
                <>
                  <Coins className="w-3.5 h-3.5" />
                  <span>Claim to Wallet</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 2. REVENUE VISUALIZER */}
      <div className="bg-[var(--tj-color-surface-default,#0D1628)] p-5 sm:p-6 rounded-[var(--tj-radius-lg,10px)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#00B4D8]" />
              Royalty Revenue Stream
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Aggregated from settled on-chain sales & stream payouts
            </p>
          </div>

          <div className="bg-[#111F36] p-1 rounded-xl flex items-center self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSelectedPeriod('week')}
              className={`min-h-[44px] px-3.5 text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer border-0 transition-all ${
                selectedPeriod === 'week' ? 'bg-[#00B4D8] text-[#04101D]' : 'bg-transparent text-slate-400 hover:text-white'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setSelectedPeriod('month')}
              className={`min-h-[44px] px-3.5 text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer border-0 transition-all ${
                selectedPeriod === 'month' ? 'bg-[#00B4D8] text-[#04101D]' : 'bg-transparent text-slate-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        <div className="w-full h-[220px] pt-2">
          <ResponsiveContainerRC width="100%" height="100%">
            <BarChartRC data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxisRC
                dataKey="name"
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxisRC
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                axisLine={false}
                tickLine={false}
              />
              <TooltipRC content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.03)' }} />
              <LegendRC
                verticalAlign="top"
                height={34}
                iconSize={10}
                iconType="circle"
                wrapperStyle={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.08em' }}
              />
              <BarRC dataKey="Streams" name="Stream Payouts" fill="#00B4D8" radius={[4, 4, 0, 0]} maxBarSize={30} />
              <BarRC dataKey="NFTSales" name="NFT Royalties" fill="#a855f7" radius={[4, 4, 0, 0]} maxBarSize={30} />
            </BarChartRC>
          </ResponsiveContainerRC>
        </div>
      </div>

      {/* 3. PAYOUT PROTOCOL & LIVE LEDGER RECEIPTS */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-[var(--tj-color-surface-default,#0D1628)] p-5 rounded-[var(--tj-radius-lg,10px)] flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h5 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#00B4D8]" />
              Royalty Settlement Rules
            </h5>
            <p className="text-xs text-slate-300 leading-relaxed">
              Primary and secondary NFT settlements split 5% platform fee (`500 bps`) and creator royalties (up to 15%) atomically on TON Testnet (`-3`).
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#111F36] flex items-center justify-between">
              <span className="text-slate-400">Linked Payout Wallet</span>
              <span className="font-mono text-white">
                {payoutWallet ? `${payoutWallet.slice(0, 6)}...${payoutWallet.slice(-4)}` : 'Not Linked'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#111F36] flex items-center justify-between">
              <span className="text-slate-400">Active Chain</span>
              <span className="font-mono text-[#00B4D8]">
                {getTonConfig().network} ({getTonConfig().chainId})
              </span>
            </div>
          </div>

          <a
            href={getTonConfig().scanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] w-full rounded-xl bg-[#111F36] hover:bg-[#132B49] text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <span>Open {getTonConfig().network} Explorer</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="lg:col-span-3 bg-[var(--tj-color-surface-default,#0D1628)] p-5 rounded-[var(--tj-radius-lg,10px)] space-y-4">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-black text-white uppercase tracking-widest">
              Creator Payout History ({transactions.length})
            </h5>
            <button
              type="button"
              onClick={loadRoyaltiesLedger}
              className="min-h-[44px] px-3 rounded-lg bg-[#111F36] hover:bg-[#132B49] text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer border-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="py-10 text-center rounded-xl bg-[#111F36]/60 space-y-1.5">
              <Coins className="w-7 h-7 text-slate-500 mx-auto" />
              <p className="text-sm font-semibold text-white">No Royalty Payouts Recorded Yet</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Settled NFT sales, auction royalties, and payout claims will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto no-scrollbar pr-1">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="bg-[#111F36] hover:bg-[#132B49] p-3 rounded-xl flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        tx.category === 'nft'
                          ? 'bg-purple-500/15 text-purple-400'
                          : tx.category === 'claim'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-blue-500/15 text-blue-400'
                      }`}
                    >
                      {tx.category === 'nft' ? (
                        <Gem className="w-4 h-4" />
                      ) : tx.category === 'claim' ? (
                        <Wallet className="w-4 h-4" />
                      ) : (
                        <Music className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white block truncate">{tx.track}</span>
                      <span className="text-[11px] font-medium text-slate-400 block">
                        {tx.type} · {tx.status}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-mono tabular-nums font-bold block ${
                        tx.category === 'nft'
                          ? 'text-purple-300'
                          : tx.category === 'claim'
                          ? 'text-emerald-400'
                          : 'text-[#00B4D8]'
                      }`}
                    >
                      +{tx.amount.toFixed(3)} {tx.token}
                    </span>
                    <span className="text-[11px] text-slate-400 block">{tx.date}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
