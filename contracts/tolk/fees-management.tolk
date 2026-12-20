tolk 1.5

const MIN_GRAMS_FOR_STORAGE: coins = grams("0.05")
const MIN_MINT_FEE: coins = grams("0.05")
const MIN_TRANSFER_GAS: coins = grams("0.05")
const EXCESS_REFUND_THRESHOLD: coins = grams("0.01")

const BPS_DENOMINATOR: uint16 = 10000
const DEFAULT_PLATFORM_FEE_BPS: uint16 = 500
const MAX_PLATFORM_FEE_BPS: uint16 = 1000
const MAX_CREATOR_ROYALTY_BPS: uint16 = 1500
const BATCH_SIZE_LIMIT: uint16 = 250
const DEFAULT_MIN_AUCTION_DURATION: uint32 = 60
const DEFAULT_AUCTION_EXTENSION_SECONDS: uint32 = 300
