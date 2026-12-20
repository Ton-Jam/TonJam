import React, { useMemo, useState, useEffect } from 'react';
import {
  Shield,
  TrendingUp,
  Activity,
  Coins,
  ExternalLink,
  Rocket,
  Settings as SettingsIcon,
  CheckCircle2,
  AlertCircle,
  Clock,
  UserCheck,
  FileText,
  Sparkles,
  Megaphone,
  LayoutGrid,
  Award,
  Wallet,
} from 'lucide-react';
import { useAudio } from '@/contexts/AudioContext';
import { TON_LOGO } from '@/constants';
import { useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import {
  deployTonJamCollection,
  deployTonJamMarketplace,
  TONJAM_COLLECTION_ADDRESS,
  TONJAM_MARKETPLACE_ADDRESS,
} from '@/services/tonService';
import { toast } from 'sonner';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { authFetch } from '@/lib/apiClient';
import { AdminAuditLog, UserProfile, TreasuryStats } from '@/types';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { governanceService } from '@/services/governanceService';
import { treasuryService } from '@/services/treasuryService';
import { subscribeAuditLogs } from '@/services/campaignService';
import { SponsoredCampaignManager } from '@/components/admin/SponsoredCampaignManager';
import { AnnouncementManager } from '@/components/admin/AnnouncementManager';
import { ContentManager } from '@/components/admin/ContentManager';
import { TaskManager } from '@/components/admin/TaskManager';

function normalizeAdminSocialLinks(req: any): Array<{ platform: string; url: string }> {
  const result: Array<{ platform: string; url: string }> = [];
  const raw = req?.socialLinks;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item.url === 'string' && item.url.trim()) {
        result.push({ platform: String(item.platform || 'link'), url: item.url.trim() });
      }
    }
  } else if (raw && typeof raw === 'object') {
    for (const [platform, url] of Object.entries(raw)) {
      if (typeof url === 'string' && url.trim()) {
        result.push({ platform, url: url.trim() });
      }
    }
  }
  const fallbackMap = req?.socialLinksMap || req?.socialsMap;
  if (result.length === 0 && fallbackMap && typeof fallbackMap === 'object') {
    for (const [platform, url] of Object.entries(fallbackMap)) {
      if (typeof url === 'string' && url.trim()) {
        result.push({ platform, url: url.trim() });
      }
    }
  }
  return result;
}

type AdminTab =
  | 'overview'
  | 'campaigns'
  | 'announcements'
  | 'content'
  | 'tasks'
  | 'verifications'
  | 'users'
  | 'treasury'
  | 'withdrawals'
  | 'audit';

const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const { transactions } = useAudio();
  const safeTransactions = transactions || [];
  const [tonConnectUI] = useTonConnectUI();
  const userAddress = useTonAddress();

  const [isDeployingCollection, setIsDeployingCollection] = useState(false);
  const [isDeployingMarketplace, setIsDeployingMarketplace] = useState(false);
  const [deployedCollection, setDeployedCollection] = useState(
    localStorage.getItem('tonjam_collection_address') || TONJAM_COLLECTION_ADDRESS
  );
  const [deployedMarketplace, setDeployedMarketplace] = useState(
    localStorage.getItem('tonjam_marketplace_address') || TONJAM_MARKETPLACE_ADDRESS
  );

  const [verificationRequests, setVerificationRequests] = useState<any[]>([]);
  const [isVerifying, setIsVerifying] = useState<string | null>(null);
  const [reviewerNotesMap, setReviewerNotesMap] = useState<Record<string, string>>({});

  const pendingVerificationsCount = useMemo(
    () => verificationRequests.filter((req) => req.status === 'pending').length,
    [verificationRequests]
  );

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [updatingUserUid, setUpdatingUserUid] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});
  const [roleFilter, setRoleFilter] = useState('all');
  const [minTransactions, setMinTransactions] = useState(0);
  const [ledgerSearch, setLedgerSearch] = useState('');

  const filteredUsers = useMemo(() => {
    return allUsers.filter((user) => {
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      const matchesActivity = (user.transactions?.length || 0) >= minTransactions;
      return matchesRole && matchesActivity;
    });
  }, [allUsers, roleFilter, minTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return safeTransactions.slice(0, 50);
    return safeTransactions
      .filter(
        (tx) =>
          String(tx.trackTitle || '').toLowerCase().includes(q) ||
          String(tx.recipientAddress || '').toLowerCase().includes(q) ||
          String(tx.id || '').toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [safeTransactions, ledgerSearch]);

  const [treasuryStats, setTreasuryStats] = useState<TreasuryStats | null>(null);
  const [allProposals, setAllProposals] = useState<any[]>([]);
  const [isExecuting, setIsExecuting] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  useEffect(() => {
    const unsubStats = treasuryService.subscribeToStats(setTreasuryStats);
    const unsubProposals = governanceService.getProposals(setAllProposals);
    const unsubAudit = subscribeAuditLogs(setAuditLogs);
    return () => {
      unsubStats();
      unsubProposals();
      unsubAudit();
    };
  }, []);

  useEffect(() => {
    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snap) => {
        setAllUsers(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile)));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    const unsubVerifications = onSnapshot(
      query(collection(db, 'verificationRequests'), orderBy('submittedAt', 'desc'), limit(100)),
      (snap) => {
        setVerificationRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'verificationRequests')
    );

    return () => {
      unsubUsers();
      unsubVerifications();
    };
  }, []);

  const handleExecuteTreasury = async (proposal: any) => {
    const recipientId = proposal.recipientId || proposal.creatorId;
    const recipientName = proposal.recipientName || proposal.creatorName || 'Unknown Recipient';
    const amount = Number(proposal.requestedAmount ?? proposal.amount ?? 0);
    if (!recipientId || amount <= 0) {
      toast.error('Proposal is missing a valid recipient or grant amount');
      return;
    }

    setIsExecuting(proposal.id);
    try {
      await governanceService.executeTreasuryProposal(
        proposal.id,
        recipientId,
        recipientName,
        amount,
        proposal.category === 'Artist Grant' ? 'artist_grant' : 'feature_development'
      );
      toast.success('Funds distributed and proposal executed!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to execute treasury proposal');
    } finally {
      setIsExecuting(null);
    }
  };

  const submitVerificationDecision = async (
    request: any,
    decision: 'approved' | 'needs_revision' | 'rejected',
    defaultNotes: string
  ) => {
    setIsVerifying(request.id);
    const notes = reviewerNotesMap[request.id]?.trim() || defaultNotes;
    try {
      const res = await authFetch(
        `/api/admin/verifications/${encodeURIComponent(request.id)}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision, feedback: notes }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to update verification (${decision})`);
      }
      toast.success(
        decision === 'approved'
          ? `Artist ${request.artistName} verified!`
          : decision === 'needs_revision'
            ? `Revision requested for ${request.artistName}`
            : 'Verification rejected'
      );
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update verification decision');
    } finally {
      setIsVerifying(null);
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    setUpdatingUserUid(userId);
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Failed to update user role');
      toast.success(`Role updated successfully to ${newRole}`);
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update user role');
    } finally {
      setUpdatingUserUid(null);
    }
  };

  const handleDeployCollection = async () => {
    if (!userAddress) {
      toast.error('Please connect your wallet first');
      return;
    }
    const metadataUrl = import.meta.env.VITE_COLLECTION_METADATA_URL;
    if (!metadataUrl) {
      toast.error('Collection metadata URL (VITE_COLLECTION_METADATA_URL) is not configured.');
      return;
    }
    setIsDeployingCollection(true);
    try {
      const address = await deployTonJamCollection(tonConnectUI, userAddress, metadataUrl);
      setDeployedCollection(address);
      localStorage.setItem('tonjam_collection_address', address);
      toast.success('Collection contract deployment initiated!');
    } catch {
      toast.error('Failed to deploy collection contract');
    } finally {
      setIsDeployingCollection(false);
    }
  };

  const handleDeployMarketplace = async () => {
    if (!userAddress) {
      toast.error('Please connect your wallet first');
      return;
    }
    setIsDeployingMarketplace(true);
    try {
      const address = await deployTonJamMarketplace(tonConnectUI, userAddress, userAddress);
      setDeployedMarketplace(address);
      localStorage.setItem('tonjam_marketplace_address', address);
      toast.success('Marketplace contract deployment initiated!');
    } catch {
      toast.error('Failed to deploy marketplace contract');
    } finally {
      setIsDeployingMarketplace(false);
    }
  };

  const platformStats = useMemo(() => {
    const totalVolume = safeTransactions.reduce((acc, tx) => acc + tx.amount, 0);
    const totalFees = safeTransactions.reduce((acc, tx) => acc + tx.platformFee, 0);
    const streamCount = safeTransactions.filter((tx) => tx.type === 'stream').length;
    const saleCount = safeTransactions.filter((tx) => tx.type === 'nft_sale').length;
    return {
      totalVolume: totalVolume.toFixed(4),
      totalFees: totalFees.toFixed(4),
      streamCount,
      saleCount,
    };
  }, [safeTransactions]);

  const tabs: Array<{ id: AdminTab; label: string; badge?: number; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Activity className="h-3.5 w-3.5" /> },
    { id: 'campaigns', label: 'Campaigns', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-3.5 w-3.5" /> },
    { id: 'content', label: 'Content', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'tasks', label: 'Tasks', icon: <Award className="h-3.5 w-3.5" /> },
    {
      id: 'verifications',
      label: 'Verifications',
      badge: pendingVerificationsCount,
      icon: <UserCheck className="h-3.5 w-3.5" />,
    },
    { id: 'users', label: 'Users', icon: <Shield className="h-3.5 w-3.5" /> },
    { id: 'treasury', label: 'Treasury', icon: <Coins className="h-3.5 w-3.5" /> },
    { id: 'withdrawals', label: 'Withdrawals', icon: <Wallet className="h-3.5 w-3.5" /> },
    { id: 'audit', label: 'Audit Log', icon: <FileText className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#080D1A] text-white px-4 pt-5 pb-28 overflow-x-clip">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Header */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#00B4D8]">
                TonJam Control Center
              </p>
              <h1 className="mt-1 flex items-center gap-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Admin Dashboard
                <Shield className="h-6 w-6 text-white/30" />
              </h1>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-[#121620] px-4 py-3">
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                  Platform Fees
                </p>
                <p className="text-base font-bold text-white tabular-nums">
                  {platformStats.totalFees} GRAM
                </p>
              </div>
              <img src={TON_LOGO} className="h-6 w-6" alt="TON" />
            </div>
          </div>

          {/* Scrollable single-line tab bar */}
          <nav
            aria-label="Admin sections"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[#121620] p-1.5"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#00B4D8] text-[#080D1A]'
                      : 'text-white/65 hover:bg-[#182032] hover:text-white'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                        active ? 'bg-[#080D1A]/20 text-[#080D1A]' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'Total Volume', value: `${platformStats.totalVolume} GRAM`, icon: <TrendingUp className="h-4 w-4" />, tone: 'text-[#00B4D8]' },
                { label: 'Revenue (Fees)', value: `${platformStats.totalFees} GRAM`, icon: <Coins className="h-4 w-4" />, tone: 'text-emerald-300' },
                { label: 'Total Streams', value: platformStats.streamCount.toLocaleString(), icon: <Activity className="h-4 w-4" />, tone: 'text-sky-300' },
                { label: 'NFT Sales', value: platformStats.saleCount.toLocaleString(), icon: <Shield className="h-4 w-4" />, tone: 'text-white' },
                {
                  label: 'Pending Verifications',
                  value: pendingVerificationsCount.toLocaleString(),
                  icon: <UserCheck className="h-4 w-4" />,
                  tone: pendingVerificationsCount > 0 ? 'text-amber-300' : 'text-white',
                  onClick: () => setActiveTab('verifications'),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  onClick={stat.onClick}
                  className={`rounded-2xl bg-[#121620] p-4 space-y-2 ${
                    stat.onClick ? 'cursor-pointer hover:bg-[#182032] transition-colors' : ''
                  }`}
                >
                  <div className={`inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#182032] ${stat.tone}`}>
                    {stat.icon}
                  </div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                    {stat.label}
                  </p>
                  <p className="text-lg font-bold text-white tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Manage Campaigns', desc: 'Upload banners & verify', tab: 'campaigns' as AdminTab },
                { label: 'Announcements', desc: 'Schedule platform notices', tab: 'announcements' as AdminTab },
                { label: 'Featured Content', desc: 'Tracks, artists & NFTs', tab: 'content' as AdminTab },
                { label: 'Audit Trail', desc: `${auditLogs.length} recorded actions`, tab: 'audit' as AdminTab },
              ].map((q) => (
                <button
                  key={q.tab}
                  type="button"
                  onClick={() => setActiveTab(q.tab)}
                  className="rounded-2xl bg-[#121620] p-4 text-left hover:bg-[#182032] transition-colors"
                >
                  <p className="text-xs font-bold text-white">{q.label}</p>
                  <p className="mt-1 text-[11px] text-white/50">{q.desc}</p>
                </button>
              ))}
            </div>

            {/* Contracts (preserved read-only/admin actions) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    NFT Collection Contract
                  </h3>
                  <Rocket className="h-4 w-4 text-white/30" />
                </div>
                <div className="rounded-xl bg-[#080D1A] p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-white/45 mb-1">
                    Deployed Address
                  </p>
                  <p className="text-xs font-mono break-all">
                    {deployedCollection.startsWith('EQB_') ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-300">
                        <AlertCircle className="h-3.5 w-3.5" /> Not Deployed (Placeholder)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {deployedCollection}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDeployCollection}
                  disabled={isDeployingCollection}
                  className="w-full rounded-xl bg-[#182032] py-3 text-xs font-semibold text-white hover:bg-[#1f2942] disabled:opacity-50"
                >
                  {isDeployingCollection ? 'Deploying...' : 'Deploy Collection Contract'}
                </button>
              </div>

              <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Marketplace Contract
                  </h3>
                  <SettingsIcon className="h-4 w-4 text-white/30" />
                </div>
                <div className="rounded-xl bg-[#080D1A] p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-white/45 mb-1">
                    Deployed Address
                  </p>
                  <p className="text-xs font-mono break-all">
                    {deployedMarketplace.startsWith('EQB_') ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-300">
                        <AlertCircle className="h-3.5 w-3.5" /> Not Deployed (Placeholder)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {deployedMarketplace}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDeployMarketplace}
                  disabled={isDeployingMarketplace}
                  className="w-full rounded-xl bg-[#182032] py-3 text-xs font-semibold text-white hover:bg-[#1f2942] disabled:opacity-50"
                >
                  {isDeployingMarketplace ? 'Deploying...' : 'Deploy Marketplace Contract'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'campaigns' && <SponsoredCampaignManager />}
        {activeTab === 'announcements' && <AnnouncementManager />}
        {activeTab === 'content' && <ContentManager />}
        {activeTab === 'tasks' && <TaskManager />}

        {/* Withdrawals */}
        {activeTab === 'withdrawals' && (
          <div className="rounded-2xl bg-[#121620] p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Platform Withdrawals</h2>
            <div className="rounded-xl bg-[#080D1A] p-8 text-center">
              <Wallet className="mx-auto mb-3 h-8 w-8 text-white/25" />
              <p className="text-sm font-semibold text-white/75">No pending withdrawal requests</p>
              <p className="mt-1 text-xs text-white/45">
                Artist payout requests will appear here once submitted and queued for verification.
              </p>
            </div>
          </div>
        )}

        {/* Users */}
        {activeTab === 'users' && (
          <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white">User Role Management</h2>
              <div className="flex gap-2">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value="user">Collector</option>
                  <option value="artist">Artist</option>
                  <option value="admin">Admin</option>
                </select>
                <select
                  value={minTransactions}
                  onChange={(e) => setMinTransactions(parseInt(e.target.value, 10) || 0)}
                  className="rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white outline-none"
                >
                  <option value={0}>Any Activity</option>
                  <option value={1}>Active (&gt;0 txs)</option>
                  <option value={10}>Very Active (&gt;10 txs)</option>
                </select>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="rounded-xl bg-[#080D1A] p-8 text-center text-xs text-white/45">
                No users found
              </p>
            ) : (
              <div className="space-y-2">
                {filteredUsers.map((user) => (
                  <div
                    key={user.uid}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#080D1A] p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          className="h-9 w-9 rounded-full object-cover"
                          alt={user.name}
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#182032] text-xs font-bold uppercase text-white">
                          {user.name?.charAt(0) || '?'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{user.name}</p>
                        <p className="truncate text-[11px] text-white/50">
                          @{user.username || user.uid.slice(0, 8)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase ${
                          user.role === 'admin'
                            ? 'bg-rose-500/15 text-rose-300'
                            : user.role === 'artist'
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-white/10 text-white/70'
                        }`}
                      >
                        {user.role || 'user'}
                      </span>
                      <select
                        value={selectedRoles[user.uid] || user.role || 'user'}
                        onChange={(e) =>
                          setSelectedRoles((prev) => ({ ...prev, [user.uid]: e.target.value }))
                        }
                        disabled={updatingUserUid === user.uid}
                        className="rounded-xl bg-[#182032] px-2.5 py-1.5 text-xs text-white outline-none disabled:opacity-50"
                      >
                        <option value="user">User</option>
                        <option value="artist">Artist</option>
                        <option value="admin">Admin</option>
                      </select>
                      {selectedRoles[user.uid] && selectedRoles[user.uid] !== user.role && (
                        <button
                          type="button"
                          onClick={() => handleRoleChange(user.uid, selectedRoles[user.uid])}
                          disabled={updatingUserUid === user.uid}
                          className="rounded-xl bg-[#00B4D8] px-3 py-1.5 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
                        >
                          {updatingUserUid === user.uid ? 'Saving...' : 'Save'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Artist Verifications */}
        {activeTab === 'verifications' && (
          <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white">Artist Verification Requests</h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-300 tabular-nums">
                  <Clock className="h-3 w-3" /> {pendingVerificationsCount} Pending
                </span>
                <span className="rounded-lg bg-[#182032] px-2.5 py-1 text-white/65 tabular-nums">
                  {verificationRequests.length} Total
                </span>
              </div>
            </div>

            {verificationRequests.length === 0 ? (
              <p className="rounded-xl bg-[#080D1A] p-8 text-center text-xs text-white/45">
                No verification requests in queue
              </p>
            ) : (
              <div className="space-y-3">
                {verificationRequests.map((req) => (
                  <div key={req.id} className="rounded-xl bg-[#080D1A] p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : req.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-300'
                              : req.status === 'needs_revision'
                                ? 'bg-orange-500/15 text-orange-300'
                                : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {req.status === 'needs_revision' ? 'Needs Revision' : req.status}
                      </span>
                      <span className="text-sm font-bold text-white">{req.artistName}</span>
                      <span className="font-mono text-[11px] text-white/45">
                        UID: {req.userId?.slice(0, 8)}...
                      </span>
                    </div>

                    <p className="text-xs text-white/65">
                      {req.metadata?.genre || req.genre || 'Genre'} ·{' '}
                      {req.metadata?.bio || req.bio || 'No bio provided'}
                    </p>

                    <div className="flex flex-wrap gap-3">
                      {normalizeAdminSocialLinks(req).map((s, idx) => (
                        <a
                          key={idx}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-[#00B4D8] hover:underline"
                        >
                          {s.platform} <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>

                    {req.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="Optional reviewer note..."
                          value={reviewerNotesMap[req.id] || ''}
                          onChange={(e) =>
                            setReviewerNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          className="min-w-0 flex-1 rounded-xl bg-[#121620] px-3 py-2 text-xs text-white placeholder:text-white/35 outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isVerifying === req.id}
                            onClick={() =>
                              submitVerificationDecision(
                                req,
                                'rejected',
                                'Verification request declined'
                              )
                            }
                            className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={isVerifying === req.id}
                            onClick={() =>
                              submitVerificationDecision(
                                req,
                                'needs_revision',
                                'Please update your social links and resubmit.'
                              )
                            }
                            className="rounded-xl bg-orange-500/15 px-3 py-2 text-xs font-semibold text-orange-300"
                          >
                            Revision
                          </button>
                          <button
                            type="button"
                            disabled={isVerifying === req.id}
                            onClick={() =>
                              submitVerificationDecision(
                                req,
                                'approved',
                                'Verified by administrator'
                              )
                            }
                            className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-[#080D1A]"
                          >
                            {isVerifying === req.id ? 'Saving...' : 'Verify'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Treasury */}
        {activeTab === 'treasury' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#121620] p-4">
                <p className="text-[11px] uppercase tracking-wider text-white/50">Treasury Balance</p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">
                  {treasuryStats?.balance?.toFixed(2) || '0.00'} GRAM
                </p>
              </div>
              <div className="rounded-2xl bg-[#121620] p-4">
                <p className="text-[11px] uppercase tracking-wider text-white/50">Fees Collected</p>
                <p className="mt-1 text-xl font-bold text-emerald-300 tabular-nums">
                  +{treasuryStats?.totalFeesCollected?.toFixed(2) || '0.00'} GRAM
                </p>
              </div>
              <div className="rounded-2xl bg-[#121620] p-4">
                <p className="text-[11px] uppercase tracking-wider text-white/50">Grants Allocated</p>
                <p className="mt-1 text-xl font-bold text-amber-300 tabular-nums">
                  {treasuryStats?.totalGrantsAllocated?.toFixed(2) || '0.00'} GRAM
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#121620] p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Treasury Governance Proposals</h2>
              {allProposals.filter(
                (p) => (p.category === 'Treasury' || p.category === 'Artist Spotlight') && p.status === 'passed'
              ).length === 0 ? (
                <p className="rounded-xl bg-[#080D1A] p-8 text-center text-xs text-white/45">
                  No executable treasury proposals found
                </p>
              ) : (
                allProposals
                  .filter(
                    (p) =>
                      (p.category === 'Treasury' || p.category === 'Artist Spotlight') &&
                      p.status === 'passed'
                  )
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#080D1A] p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{p.title}</p>
                        <p className="text-xs text-white/55">
                          Proposed by {p.creatorName} · {p.forVotes} For / {p.againstVotes} Against
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isExecuting === p.id}
                        onClick={() => handleExecuteTreasury(p)}
                        className="rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
                      >
                        {isExecuting === p.id ? 'Executing...' : 'Execute & Distribute'}
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* Audit Log */}
        {activeTab === 'audit' && (
          <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">Immutable Admin Audit Log</h2>
              <p className="text-xs text-white/55">
                Every campaign approval, payment verification, waiver, announcement, and curation change is recorded permanently.
              </p>
            </div>
            {auditLogs.length === 0 ? (
              <div className="rounded-xl bg-[#080D1A] p-8 text-center text-xs text-white/45">
                No audit entries recorded yet
              </div>
            ) : (
              <div className="space-y-2">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#080D1A] px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-semibold text-white">
                        {log.action.replace(/_/g, ' ')}
                        <span className="ml-2 font-mono text-[11px] text-[#00B4D8]">
                          {log.targetId}
                        </span>
                      </p>
                      {log.note && <p className="text-[11px] text-white/55 truncate">{log.note}</p>}
                    </div>
                    <div className="text-right text-[11px] text-white/45 tabular-nums">
                      <p>{new Date(log.createdAt).toLocaleString()}</p>
                      <p className="font-mono">by {log.actorUid.slice(0, 8)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Transaction Ledger */}
        {activeTab === 'overview' && (
          <div className="rounded-2xl bg-[#121620] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-white">Global Transaction Ledger</h3>
              <input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search track or address..."
                className="w-full sm:w-64 rounded-xl bg-[#080D1A] px-3 py-2 text-xs text-white placeholder:text-white/35 outline-none"
              />
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[700px] text-left">
                <thead>
                  <tr className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                    <th className="pb-3 pr-3">Time</th>
                    <th className="pb-3 pr-3">Type</th>
                    <th className="pb-3 pr-3">Asset</th>
                    <th className="pb-3 pr-3">Amount</th>
                    <th className="pb-3 pr-3">Fee</th>
                    <th className="pb-3 pr-3">Artist Share</th>
                    <th className="pb-3">Recipient</th>
                  </tr>
                </thead>
                <tbody className="text-xs tabular-nums">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-white/40">
                        No transactions recorded in the current epoch.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#182032]/60 transition-colors">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-white/55">
                          {new Date(tx.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-md bg-[#182032] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#00B4D8]">
                            {(tx.type || 'tx').replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 max-w-[140px] truncate text-white">
                          {tx.trackTitle || 'Unknown'}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-white">{tx.amount} GRAM</td>
                        <td className="py-2.5 pr-3 font-mono text-amber-300">+{tx.platformFee}</td>
                        <td className="py-2.5 pr-3 font-mono text-emerald-300">+{tx.artistShare}</td>
                        <td className="py-2.5 font-mono text-[11px] text-white/55">
                          {tx.recipientAddress
                            ? `${tx.recipientAddress.slice(0, 6)}...${tx.recipientAddress.slice(-4)}`
                            : 'Unknown'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
