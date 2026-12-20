tolk 1.5

import "fees-management"

type SnakeString = string

struct OffchainMetadataReply {
    prefix: uint8 = 0x01
    string: SnakeString
}

struct RoyaltyParams {
    numerator: uint16
    denominator: uint16
    royaltyAddress: address
}

struct CollectionContent {
    collectionMetadata: cell
    commonContent: SnakeString
}

struct TonJamCollectionStorage {
    adminAddress: address
    nextItemIndex: uint64
    content: Cell<CollectionContent>
    nftItemCode: cell
    royaltyParams: Cell<RoyaltyParams>
    mintPaused: bool
}

fun TonJamCollectionStorage.load(): TonJamCollectionStorage {
    return TonJamCollectionStorage.fromCell(contract.getData())
}

fun TonJamCollectionStorage.save(self) {
    contract.setData(self.toCell())
}

struct NftProvenanceAndStaking {
    originalOwner: address
    creatorAddress: address
    royaltyBps: uint16
    isStaked: bool
    stakedAt: uint32
    lockPeriod: uint32
    rewardPerSecondNano: coins
    lastClaimAt: uint32
}

struct NftItemStorage {
    index: uint64
    collectionAddress: address
    ownerAddress: address?
    content: cell?
    provenanceAndStaking: Cell<NftProvenanceAndStaking>?
}

fun NftItemStorage.load(): NftItemStorage {
    return NftItemStorage.fromCell(contract.getData())
}

fun NftItemStorage.save(self) {
    contract.setData(self.toCell())
}

fun NftItemStorage.isInitialized(self): bool {
    return self.ownerAddress != null
}

struct SaleListingParties {
    sellerAddress: address
    nftOwnerAddress: address
    creatorAddress: address
}

struct SaleListing {
    parties: Cell<SaleListingParties>
    price: coins
    royaltyBps: uint16
    createdAt: uint32
}

struct AuctionParticipants {
    sellerAddress: address
    creatorAddress: address
    highestBidder: address?
}

struct AuctionState {
    participants: Cell<AuctionParticipants>
    minBid: coins
    highestBid: coins
    royaltyBps: uint16
    endTime: uint32
    resolved: bool
}

struct EscrowParticipants {
    nftAddress: address
    sellerAddress: address
    expectedBuyerOrBidder: address
}

struct EscrowLock {
    participants: Cell<EscrowParticipants>
    lockedAmount: coins
    createdAt: uint32
}

struct TonJamMarketplaceStorage {
    adminAddress: address
    feeDestination: address
    feeBps: uint16
    paused: bool
    totalEscrowGrams: coins
    listings: map<address, SaleListing>
    auctions: map<address, AuctionState>
    escrows: map<address, EscrowLock>
}

fun TonJamMarketplaceStorage.load(): TonJamMarketplaceStorage {
    return TonJamMarketplaceStorage.fromCell(contract.getData())
}

fun TonJamMarketplaceStorage.save(self) {
    contract.setData(self.toCell())
}

struct SaleBreakdown {
    gross: coins
    platformFee: coins
    creatorRoyalty: coins
    sellerProceeds: coins
}

fun computeSaleBreakdown(gross: coins, platformFeeBps: uint16, creatorRoyaltyBps: uint16): SaleBreakdown {
    val clampedRoyalty: uint16 = creatorRoyaltyBps > MAX_CREATOR_ROYALTY_BPS
        ? MAX_CREATOR_ROYALTY_BPS
        : creatorRoyaltyBps;
    val clampedPlatform: uint16 = platformFeeBps > MAX_PLATFORM_FEE_BPS
        ? MAX_PLATFORM_FEE_BPS
        : platformFeeBps;

    val platformFee: coins = mulDivFloor(gross, clampedPlatform, BPS_DENOMINATOR);
    val creatorRoyalty: coins = mulDivFloor(gross, clampedRoyalty, BPS_DENOMINATOR);
    val sellerProceeds: coins = gross - platformFee - creatorRoyalty;

    return {
        gross,
        platformFee,
        creatorRoyalty,
        sellerProceeds,
    };
}
