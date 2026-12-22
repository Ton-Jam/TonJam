
import type { Timestamp } from 'firebase/firestore';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  iconUrl?: string;
  criteria: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface UserAchievement {
  id: string;
  userId: string;
  achievementId: string;
  unlockedAt: string;
}

export interface Collection {
  id: string;
  artistId: string;
  name: string;
  description?: string;
  coverUrl: string;
  nftIds: string[]; // List of NFT IDs in this collection
  createdAt: string;
  updatedAt?: string;
  floorPrice?: string;
}

export interface CollabMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface CollabRequest {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  status: 'pending' | 'accepted' | 'rejected';
  proposedSplit: number; // percentage for sender
  trackTitle: string;
  description: string;
  messages: CollabMessage[];
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'track_upload' | 'nft_sale' | 'event' | 'bid_update' | 'price_drop' | 'general';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface NotificationPreferences {
  userId: string;
  directAlerts: boolean;
  marketActivity: boolean;
  dropsAndReleases: boolean;
  socialSignals: boolean;
  bidAlerts: boolean;
  saleEvents: boolean;
  revenueThreshold?: number;
}

export interface TokenGating {
  enabled: boolean;
  tokenAddress?: string; // Address of the required token or NFT collection
  minAmount?: string; // Minimum amount required (e.g. "100" for tokens, "1" for NFT)
  tokenSymbol?: string; // Display symbol (e.g. "JAM", "GRAM")
  tokenType: 'jetton' | 'nft'; // GRAM specific types
}

export class Track {
  id!: string;
  songId!: string;
  albumId?: string;
  album?: string;
  title!: string;
  artist!: string;
  artistId!: string;
  artistAvatar?: string;
  coverUrl!: string;
  audioUrl!: string;
  duration!: number; // in seconds
  genre: string = 'Unknown';
  mood?: 'chill' | 'energetic' | 'focus' | 'happy' | 'melancholic' | 'Unknown' | string = 'Unknown';
  isNFT!: boolean;
  nftId?: string;
  nftPrice?: string;
  nftCollection?: string;
  isHighFidelity?: boolean;
  artistVerified?: boolean;
  price?: string; 
  listingType?: 'fixed' | 'auction';
  auctionDuration?: string;
  streamingPrice?: string;
  editions?: string;
  minted?: number;
  editionType?: string;
  rarity?: string;
  royalty?: string;
  bpm?: number = 0;
  key?: string = '';
  bitrate?: string; // e.g. "FLAC", "320kbps"
  playCount?: number = 0;
  streams?: number; // Alias for playCount used in UI
  likes?: number = 0;
  jamScore?: number;
  releaseDate?: string;
  tags?: string[];
  ipfsUrl?: string; // Decentralized metadata/audio link
  cid?: string; // Content Identifier
  description?: string;
  audioIpfsUrl?: string;
  coverIpfsUrl?: string;
  metadataIpfsUrl?: string;
  royaltySplits?: RoyaltySplit[];
  lyrics?: string = '';
  isExclusive?: boolean;
  isExplicit?: boolean;
  recommendationReason?: string;
  recommendationScore?: number;
  isCollaboration?: boolean;
  createdAt!: string | number;
  tokenGating?: TokenGating;
  isDrmProtected?: boolean;
  watermarkText?: string;
  floorPriceChange?: number; // Percentage change, e.g., 5.2 or -2.1
  isLocal?: boolean;
  isDownloaded?: boolean;
  fileSize?: string;
}

export interface NFTTrait {
  trait_type: string;
  value: string | number;
}

export interface NFTHistory {
  event: string;
  from: string;
  to: string;
  date: string;
  price?: string;
}

export interface NFTOffer {
  id: string;
  offerer: string;
  price: string;
  duration: string;
  timestamp: string;
}

export interface Listing {
  id: string;
  nftId: string;
  nftAddress?: string;
  sellerId: string;
  price: string;
  status: 'active' | 'sold' | 'cancelled';
  buyerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExclusiveContent {
  id: string;
  title: string;
  type: 'video' | 'track' | 'image' | 'document';
  url: string;
  description?: string;
}

export interface NFTItem {
  id: string;
  trackId: string;
  title: string;
  owner: string;
  ownerId?: string;
  creator: string;
  creatorId?: string;
  artist?: string;
  artistId?: string;
  nftCollection?: string;
  likes?: number;
  price: string;
  imageUrl: string;
  coverUrl?: string; // Alias for imageUrl
  audioUrl?: string;
  audioIpfsUrl?: string;
  rarity?: string;
  edition: string;
  supply?: number;
  minted?: number;
  isAuction?: boolean;
  contractAddress?: string;
  nftContractAddress?: string;
  tokenId?: string;
  royaltySplits?: RoyaltySplit[];
  stems_available?: boolean;
  artistVerified?: boolean;
  description?: string;
  traits?: NFTTrait[];
  attributes?: NFTTrait[]; // Alias for traits
  history?: NFTHistory[];
  offers?: NFTOffer[];
  exclusiveContent?: ExclusiveContent[];
  isBundle?: boolean;
  bundleTracks?: { title: string; audioUrl: string }[];
  bundleVisuals?: { title: string; imageUrl: string }[];
  ipfsUrl?: string; // Decentralized metadata link
  cid?: string; // Content Identifier
  createdAt?: string;
  views?: number;
  // Staking specific fields
  isStaked?: boolean;
  stakedAt?: string;
  stakedLockPeriodDays?: number;
  stakedRewardsEarned?: number;
  stakedApy?: number;
  stakedOwnerAddress?: string;
  // Auction specific fields
  listingType?: 'fixed' | 'auction';
  auctionStartTime?: string; // ISO string or timestamp
  auctionEndTime?: string; // ISO string or timestamp
  auctionEndDate?: string; // Alias for auctionEndTime
  startingBid?: string;
  royalty?: number;
  tokenGating?: TokenGating;
  floorPriceChange?: number; // Percentage change, e.g., 5.2 or -2.1
}

export interface SongRequest {
  id: string;
  artistId: string;
  requesterId: string;
  requesterName: string;
  songTitle: string;
  description?: string;
  status: 'pending' | 'accepted' | 'fulfilled' | 'rejected';
  tipAmount?: string; // in GRAM
  hasTipped?: boolean;
  createdAt: string;
}

export interface Collaborator {
  id: string;
  userId?: string;
  address: string;
  name: string;
  role: string;
  royalty: number;
}

export interface RoyaltySplit {
  address: string;
  percentage: number; // e.g. 0.05 for 5%
  label?: string; // e.g. "Producer", "Manager"
}

export interface RoyaltySplitExtended extends RoyaltySplit {
  label: string;
}

export interface ArtistEvent {
  id: string;
  artistId: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  location: string;
  ticketUrl?: string;
  imageUrl?: string;
  bannerImageUrl?: string;
  status?: 'upcoming' | 'past' | 'cancelled';
}

export interface Collaboration {
  id: string;
  artistName: string;
  trackTitle: string;
  coverUrl: string;
}

export interface Artist {
  uid: string;
  name: string;
  username?: string;
  walletAddress?: string;
  avatarUrl: string;
  followers: number;
  verified: boolean;
  isVerifiedArtist?: boolean;
  genre?: string;
  monthlyListeners?: number;
  totalStreams?: number;
  isSpotifyVerified?: boolean;
  bio?: string;
  bannerUrl?: string;
  bannerImageUrl?: string;
  coverPhoto?: string;
  socials?: {
    x?: string;
    spotify?: string;
    instagram?: string;
    website?: string;
    telegram?: string;
  };
  royaltyConfig?: {
    streamingSplits: RoyaltySplit[];
    nftSaleSplits: RoyaltySplit[];
    streamingPercentage?: number;
    nftSaleShare?: number;
  };
  earnings?: {
    streaming: number;
    nftSales: number;
    total: number;
  };
  events?: ArtistEvent[];
  collaborations?: Collaboration[];
  collaborators?: Collaborator[];
  pinnedNftIds?: string[];
  profileTheme?: 'light' | 'dark' | 'cyberpunk' | 'ocean' | 'neon';
  playCount?: number;
  location?: string;
  isLive?: boolean;
  verificationStatus?: 'unverified' | 'pending' | 'verified' | 'rejected';
}

export interface PostComment {
  id: string;
  postId?: string;
  userId: string;
  userName: string;
  username?: string;
  userAvatar: string;
  content: string;
  timestamp: string;
  createdAt?: string;
  likes: number;
  reactions?: Record<string, number>;
  userReactions?: string[]; // Array of emojis the current user has reacted with
  replies?: PostComment[]; // Nested replies
  replyToId?: string;
}

export interface Post {
  id: string;
  userId: string;
  userName: string;
  username?: string;
  userAvatar: string;
  isVerified?: boolean;
  content: string;
  imageUrl?: string;
  video?: string;
  trackId?: string;
  track?: Track; // Optional populated track
  nftId?: string;
  nft?: NFTItem; // Optional populated NFT
  likes: number;
  isLiked?: boolean;
  reposts?: number;
  isReposted?: boolean;
  comments: number;
  commentList?: PostComment[];
  timestamp: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  createdAt?: string;
  artistId?: string;
  title?: string;
  subtitle?: string;
  type?: string;
  isExclusive?: boolean;
  paymentAmount?: string;
  paymentCurrency?: string;
  status?: string;
  artistName?: string;
  link?: string;
  targetId?: string;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  coverUrl: string;
  releaseYear: number;
  trackIds: string[];
  genre: string;
  description?: string;
}

export interface Playlist {
  id: string;
  title: string;
  coverUrl: string;
  trackCount: number;
  creator: string;
  creatorId?: string;
  description?: string;
  trackIds?: string[];
  isPrivate?: boolean;
  isCollaborative?: boolean;
  tags?: string[];
  folderId?: string;
  updatedAt?: string;
}

export interface NFTFolder {
  id: string;
  userId: string;
  name: string;
  description?: string;
  nftIds: string[];
  createdAt: string;
}

export interface PlaylistFolder {
  id: string;
  title: string;
  creator: string;
  playlistIds: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface PriceAlert {
  id: string;
  userId: string;
  nftId: string;
  nftTitle: string;
  nftImageUrl: string;
  targetPrice: string;
  condition: 'below' | 'above';
  status: 'active' | 'triggered' | 'cancelled';
  channels: ('app' | 'push' | 'email')[];
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  username: string;
  avatar: string;
  bannerUrl?: string;
  coverPhoto?: string;
  bio?: string;
  walletAddress?: string;
  followers: number;
  following: number;
  earnings: number;
  isVerifiedArtist?: boolean;
  verified?: boolean;
  milestones?: {
    totalSales: number;
    totalListeners: number;
    salesThreshold: number;
    listenersThreshold: number;
  };
  socials?: {
    x?: string;
    twitter?: string;
    spotify?: string;
    instagram?: string;
    website?: string;
    telegram?: string;
    soundcloud?: string;
  };
  email?: string;
  genre?: string;
  location?: string;
  website?: string;
  isPremium?: boolean;
  fanEngagementScore?: number;
  tonBalance?: number;
  jamBalance?: number;
  tjBalance?: number;
  stakedJam?: number;
  pendingJamRewards?: number;
  lastStakingUpdate?: string;
  autoCompound?: boolean;
  streamingEarnings?: number;
  nftEarnings?: number;
  followedArtists?: string[];
  followedUserIds?: string[];
  likedTrackIds?: string[];
  likedNftIds?: string[];
  friends?: string[];
  favoriteGenres?: string[];
  transactions?: Transaction[];
  createdPlaylistIds?: string[];
  ownedTrackIds?: string[];
  ownedNftIds?: string[];
  listedNftIds?: string[];
  anthemId?: string;
  createdAt?: string;
  role?: 'artist' | 'collector' | 'admin';
  collectorTier?: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Legend' | 'None';
  badges?: string[];
  profileTheme?: 'light' | 'dark' | 'cyberpunk' | 'ocean' | 'neon';
  isVerified?: boolean;
  verificationStatus?: 'unverified' | 'pending' | 'needs_revision' | 'verified' | 'rejected';
  isAdmin?: boolean;
  country?: string;
  isSpotifyVerified?: boolean;
  monthlyListeners?: number;
  totalStreams?: number;
  nftsSold?: number;
  royaltyConfig?: {
    streamingSplits: RoyaltySplit[];
    nftSaleSplits: RoyaltySplit[];
  };
  collaborators?: Collaborator[];
}

export interface ArtistVerificationRequest {
  id: string;
  userId: string;
  artistName: string;
  email: string;
  userEmail?: string;
  bio: string;
  statement?: string; // New field
  genre: string;
  socialLinks?: {
    x?: string;
    twitter?: string;
    spotify?: string;
    instagram?: string;
    website?: string;
    soundcloud?: string;
    appleMusic?: string;
    audius?: string;
  } | Array<{ platform: string; url: string; }>;

  portfolioUrls?: string[];
  portfolioUrl?: string;
  status: 'pending' | 'needs_revision' | 'approved' | 'rejected';
  reviewerNotes?: string;
  reviewerId?: string;
  reviewedBy?: string;
  resolvedAt?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface User {
  uid: string;

  displayName: string;
  username?: string;
  photoURL?: string;
  email?: string;

  role: "user" | "artist" | "admin";

  isVerifiedArtist: boolean;

  tjBalance: number;
  tjPoints: number;

  createdAt: Timestamp;
  updatedAt: Timestamp;

  name?: string;
  avatar?: string;
  verified?: boolean;
  followers?: number;
  walletAddress?: string;
}

export interface Royalty {
  artistId: string;
  totalEarned: string; // Total lifetime earnings in GRAM
  pendingWithdrawal: string; // Earnings available for withdrawal
  lastWithdrawal?: string; // Last withdrawal timestamp
}

export interface Transaction {
  id: string;
  type: 'stream' | 'nft_sale' | 'nft_mint' | 'nft_purchase' | 'withdrawal' | 'platform_fee' | 'jam_purchase' | 'premium_subscription' | 'stake' | 'unstake' | 'claim_rewards' | 'reward' | 'sponsorship' | 'deposit' | 'tip' | 'fan_club_join';
  amount: number; // Total amount in GRAM or JAM
  platformFee: number; // Total platform fee
  artistShare: number; // Amount sent to artist
  recipientAddress: string;
  senderAddress?: string;
  userId?: string;
  participants?: string[];
  trackId?: string;
  trackTitle?: string;
  nftId?: string;
  timestamp: string;
  status: 'pending' | 'completed' | 'failed';
  txHash?: string;
  network?: string;
}

/** @deprecated Use canonical SponsoredCampaign (/sponsoredCampaigns) instead. */
export interface SponsoredContent {
  id: string;
  artistId: string;
  artistName: string;
  type: 'track' | 'nft' | 'announcement';
  title: string;
  description?: string;
  imageUrl: string;
  targetId?: string; // trackId or nftId
  link?: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  paymentAmount: string; // in GRAM or JAM
  paymentCurrency: 'GRAM' | 'JAM';
  durationDays: number;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

export type CampaignStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'active'
  | 'paused'
  | 'expired'
  | 'archived'
  | 'rejected';

export type CampaignPaymentStatus =
  | 'unpaid'
  | 'not_required'
  | 'pending_verification'
  | 'verified'
  | 'failed'
  | 'refunded';

export type CampaignType = 'track' | 'nft' | 'announcement' | 'partner' | 'event';
export type CampaignDestinationType = 'internal' | 'external';
export type CampaignPlacement = 'home_carousel' | 'discover_feed' | 'all';

export interface SponsoredCampaign {
  id: string;
  schemaVersion: 2;
  createdByUid: string;
  createdByRole: 'admin' | 'artist' | 'partner';
  artistId?: string;
  advertiserName: string;
  sourceLegacyCollection?: 'sponsoredContent' | 'sponsoredCampaigns';
  sourceLegacyId?: string;

  type: CampaignType;
  title: string;
  description: string;
  ctaLabel: string;
  badgeLabel: string;
  bannerUrl: string;
  bannerStoragePath?: string;
  bannerAspectRatio?: string;
  bannerContentType?: string;
  bannerSizeBytes?: number;

  destinationType: CampaignDestinationType;
  destinationUrl: string;
  targetEntityId?: string;

  placement: CampaignPlacement;
  priority: number;
  startAt: string;
  endAt: string;
  startAtMs: number;
  endAtMs: number;
  durationDays: number;

  status: CampaignStatus;
  reviewedByUid?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  publishedAt?: string;
  pausedAt?: string;
  archivedAt?: string;

  paymentRequired: boolean;
  paymentStatus: CampaignPaymentStatus;
  paymentAmount: string;
  paymentCurrency: 'GRAM' | 'JAM' | 'TON';
  paymentNetwork?: 'testnet' | 'mainnet';
  paymentReference?: string;
  paymentTxHash?: string;
  paymentSenderWallet?: string;
  paymentRecipientWallet?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: 'onchain_verifier' | 'admin_waiver';

  impressionsCount: number;
  clicksCount: number;

  createdAt: string;
  updatedAt: string;
  updatedByUid: string;
}

export type AnnouncementCategory =
  | 'platform'
  | 'feature'
  | 'maintenance'
  | 'partnership'
  | 'promo';

export type AnnouncementSeverity = 'info' | 'important' | 'warning';
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  severity: AnnouncementSeverity;
  status: AnnouncementStatus;
  ctaLabel?: string;
  destinationUrl?: string;
  publishAt: string;
  expiresAt?: string;
  publishAtMs: number;
  expiresAtMs?: number;
  pinned: boolean;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
  updatedByUid?: string;
}

export interface HomepagePromoItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  destinationUrl: string;
  imageUrl?: string;
  active: boolean;
  priority: number;
}

export interface PlatformFeaturedContent {
  featuredTrackIds: string[];
  featuredArtistIds: string[];
  recommendedNftIds: string[];
  homepagePromos: HomepagePromoItem[];
  updatedAt: string;
  updatedByUid?: string;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  action: string;
  targetCollection: string;
  targetId: string;
  beforeStatus?: string;
  afterStatus?: string;
  note?: string;
  createdAt: string;
}

export interface WithdrawalRequest {
  id: string;
  amount: string;
  currency: 'GRAM' | 'JAM';
  recipientAddress: string;
  status: 'pending' | 'completed' | 'failed';
  timestamp: string;
  txHash?: string;
}

export interface MissionTemplate {
  type:
    | "listen_new_track"
    | "follow_artist"
    | "like_track"
    | "explore_nft";

  title: string;
  description: string;

  defaultTarget: number;
  defaultReward: number;

  enabled: boolean;

  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DailyMission {
  id: string;
  title: string;
  description: string;
  reward: number;
  type: string;
  target: number;
  progress: number;
  completed: boolean;
  claimed?: boolean;
  expiresAt: number | string;
  iconName?: string;
  category?: 'Daily' | 'Streaming' | 'Social' | 'NFT' | 'Community';
}

export interface Task {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  reward: string;
  points: number;
  completed: boolean;
  claimed: boolean;
  type: 'daily' | 'achievement' | 'milestone' | 'seasonal' | 'one-time' | 'referral' | 'boost' | 'onchain' | 'social';
  progress: number;
  total: number;
  color?: string;
  iconName?: string;
  dueDate?: string;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
  priority?: 'high' | 'medium' | 'low';
  link?: string;
}

export interface TaskCompletion {
  id?: string;
  userId: string;
  taskId: string;
  completed: boolean;
  completedAt?: string;
}

export interface Proposal {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  description: string;
  status: 'active' | 'passed' | 'rejected' | 'executed';
  category: string;
  startTime: string;
  endTime: string;
  forVotes: number;
  againstVotes: number;
  voters?: string[];
  createdAt: string;
}

export interface TreasuryStats {
  balance: number; // Current balance in GRAM
  totalFeesCollected: number;
  totalGrantsAllocated: number;
  updatedAt: string;
}

export interface GrantAllocation {
  id: string;
  proposalId: string;
  recipientId: string;
  recipientName: string;
  amount: number;
  category: 'artist_grant' | 'feature_development';
  status: 'pending' | 'distributed';
  timestamp: string;
}

export interface Vote {
  id: string;
  proposalId: string;
  userId: string;
  choice: 'for' | 'against';
  power: number;
  createdAt: string;
}

export interface TrackMetadata {
  track_id: string;
  title: string;
  artist: {
    name: string;
    id: string;
  };
  album?: string;
  release_year?: number;
  sonic_attributes: {
    bpm: number;
    energy_score: number;
    valence: number;
  };
  taxonomy: {
    primary_genre: 'Pop' | 'Hip-Hop & Rap' | 'R&B & Soul' | 'Electronic & Dance' | 'Afrobeats & African' | 'Latin' | 'Rock & Alternative' | 'Country & Americana' | 'Jazz & Blues' | 'Classical & Instrumental' | 'Reggae & Dancehall' | 'Global Fusion';
    subgenres: string[];
  };
  semantic_tags: {
    moods: string[];
    activities: string[];
    textures: string[];
  };
}

export interface FanTokenBalance {
  id: string;
  userId: string;
  artistId: string;
  balance: number;
  updatedAt: string;
}

export interface UnlockedExclusiveContent {
  id: string;
  userId: string;
  artistId: string;
  contentId: string;
  unlockedAt: string;
}

export interface ArtistPoll {
  id: string;
  artistId: string;
  artistName: string;
  question: string;
  options: string[];
  status: 'active' | 'closed';
  endTime: string;
  createdAt: string;
}

export interface ArtistPollVote {
  id: string;
  pollId: string;
  userId: string;
  choiceIndex: number;
  weight: number;
  votedAt: string;
}
