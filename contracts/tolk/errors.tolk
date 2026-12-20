tolk 1.5

enum ErrorCode {
    // Authorization & Ownership (333..399)
    OnlyAdmin = 333
    OnlyCollection = 334
    OnlyOwner = 335
    ContractPaused = 336
    MintPaused = 337
    InvalidChainDestination = 338

    // TEP-62 / Collection / Item validation (400..499)
    NotInitialized = 400
    InvalidIndex = 401
    InvalidBatchSize = 402
    InsufficientMintFee = 403
    InsufficientForwardAmount = 404
    InvalidRoyaltyParams = 405
    InvalidRoyaltyDenominator = 406
    InvalidMetadataPayload = 407

    // Staking guards (500..549)
    NftAlreadyStaked = 500
    NftNotStaked = 501
    NftIsStaked = 502
    StakeLockNotExpired = 503
    InvalidLockPeriod = 504
    NoRewardsToClaim = 505

    // Marketplace & Auction guards (600..708)
    InvalidFeeBps = 600
    InvalidPrice = 601
    ListingNotFound = 602
    ListingAlreadyExists = 603
    SellerCannotBuyOwnNft = 604
    InsufficientPayment = 605
    OnlySellerCanCancel = 606
    AuctionNotFound = 607
    AuctionAlreadyExists = 608
    AuctionNotActive = 609
    AuctionEnded = 610
    AuctionStillActive = 611
    SellerCannotBid = 612
    BidTooLow = 613
    InvalidDuration = 614
    EscrowMissing = 708
}
