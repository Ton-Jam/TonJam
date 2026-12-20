tolk 1.5

import "types"

// TEP-62 / TEP-64 / TEP-66 Standard Messages
struct PayloadInRef {
    value: Cell<RemainingBitsAndRefs>
}

type ForwardPayload = PayloadInRef | RemainingBitsAndRefs

struct (0x5fcc3d14) TransferNft {
    queryId: uint64
    newOwner: address
    responseDestination: address?
    customPayload: cell?
    forwardAmount: coins
    forwardPayload: ForwardPayload
}

struct (0x05138d91) OwnershipAssigned {
    queryId: uint64
    prevOwner: address
    forwardPayload: ForwardPayload
}

struct (0xd53276db) Excesses {
    queryId: uint64
}

struct (0x2fcb26a2) GetStaticData {
    queryId: uint64
}

struct (0x8b771735) ResponseStaticData {
    queryId: uint64
    index: uint256
    collection: address
}

struct (0x693d3950) GetRoyaltyParams {
    queryId: uint64
}

struct (0xa8cb00ad) ReportRoyaltyParams {
    queryId: uint64
    numerator: uint16
    denominator: uint16
    destination: address
}

// Collection Admin & Minting Messages
struct NftDeployParams {
    ownerAddress: address
    forwardAmount: coins
    content: SnakeString
}

struct (0x00000001) DeployNft {
    queryId: uint64
    itemIndex: uint64
    attachTonAmount: coins
    initParams: Cell<NftDeployParams>
}

struct (0x00000002) BatchDeployNfts {
    queryId: uint64
    deployList: map<uint64, Cell<NftDeployParams>>
}

struct (0x00000003) ChangeCollectionAdmin {
    queryId: uint64
    newAdmin: address
}

struct (0x00000004) SetCollectionMintPaused {
    queryId: uint64
    paused: bool
}

struct (0x3e7ef0bd) MintNft {
    queryId: uint64
    ownerAddress: address
    forwardAmount: coins
    content: SnakeString
}

// Staking & Provenance Messages on TonJamNFTItem
struct (0x5a2d67ef) StakeNft {
    queryId: uint64
    lockPeriod: uint32
}

struct (0x738d22ef) UnstakeNft {
    queryId: uint64
}

struct (0x3a19e8fc) ClaimStakingRewards {
    queryId: uint64
}

// Marketplace Messages on TonJamMarketplace
struct (0x06b34714) BuyNft {
    queryId: uint64
    nftAddress: address
}

struct (0x530c391d) CancelSale {
    queryId: uint64
    nftAddress: address
}

struct (0x4a1d5e91) StartAuction {
    queryId: uint64
    nftAddress: address
    creatorAddress: address
    minBid: coins
    royaltyBps: uint16
    durationSeconds: uint32
}

struct (0x2f81c409) PlaceBid {
    queryId: uint64
    nftAddress: address
}

struct (0x91e4a712) ResolveAuction {
    queryId: uint64
    nftAddress: address
}

struct (0x77b12c01) SetMarketplacePaused {
    queryId: uint64
    paused: bool
}

struct (0x82c09d15) UpdateMarketplaceFee {
    queryId: uint64
    newFeeBps: uint16
    newFeeDestination: address
}

type CollectionMessage =
    | GetRoyaltyParams
    | DeployNft
    | MintNft
    | BatchDeployNfts
    | ChangeCollectionAdmin
    | SetCollectionMintPaused

type NftItemMessage =
    | TransferNft
    | GetStaticData
    | StakeNft
    | UnstakeNft
    | ClaimStakingRewards

type MarketplaceMessage =
    | OwnershipAssigned
    | BuyNft
    | CancelSale
    | StartAuction
    | PlaceBid
    | ResolveAuction
    | SetMarketplacePaused
    | UpdateMarketplaceFee
    | Excesses
