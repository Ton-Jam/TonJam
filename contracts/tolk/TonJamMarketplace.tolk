tolk 1.5

import "errors"
import "fees-management"
import "types"
import "messages"

contract TonJamMarketplace {
    storage: TonJamMarketplaceStorage
    incomingMessages: MarketplaceMessage
}

fun sendNftTransfer(nftAddress: address, queryId: uint64, recipient: address, responseDestination: address, tonAmount: coins) {
    val emptyPayload = beginCell().endCell().beginParse();
    val transferMessage = createMessage({
        bounce: BounceMode.Only256BitsOfBody,
        value: tonAmount,
        dest: nftAddress,
        body: TransferNft {
            queryId,
            newOwner: recipient,
            responseDestination,
            customPayload: null,
            forwardAmount: 1,
            forwardPayload: emptyPayload,
        },
    });
    transferMessage.send(SEND_MODE_REGULAR);
}

fun onInternalMessage(in: InMessage) {
    if (in.body.isEmpty()) {
        return;
    }

    val msg = lazy MarketplaceMessage.fromSlice(in.body);

    match (msg) {
        Excesses => {}

        // NFT transferred to Marketplace -> create fixed-price listing
        OwnershipAssigned => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (!storage.paused) throw ErrorCode.ContractPaused;

            val nftAddress = in.senderAddress;
            var payloadSlice: slice = match (msg.forwardPayload) {
                PayloadInRef => msg.forwardPayload.value.beginParse(),
                RemainingBitsAndRefs => msg.forwardPayload,
            };

            assert (payloadSlice.remainingBitsCount() >= 4) throw ErrorCode.InvalidPrice;
            val listingPrice: coins = payloadSlice.loadCoins();
            assert (listingPrice > 0) throw ErrorCode.InvalidPrice;

            var creatorAddress: address = msg.prevOwner;
            var royaltyBps: uint16 = DEFAULT_PLATFORM_FEE_BPS;
            if (payloadSlice.remainingBitsCount() >= 267) {
                creatorAddress = payloadSlice.loadAddress();
            }
            if (payloadSlice.remainingBitsCount() >= 16) {
                val parsedRoyalty = payloadSlice.loadUint(16) as uint16;
                royaltyBps = parsedRoyalty > MAX_CREATOR_ROYALTY_BPS
                    ? MAX_CREATOR_ROYALTY_BPS
                    : parsedRoyalty;
            }

            val existing = storage.listings.get(nftAddress);
            assert (!existing.isFound) throw ErrorCode.ListingAlreadyExists;

            storage.listings.set(nftAddress, {
                parties: SaleListingParties {
                    sellerAddress: msg.prevOwner,
                    nftOwnerAddress: msg.prevOwner,
                    creatorAddress,
                }.toCell(),
                price: listingPrice,
                royaltyBps,
                createdAt: blockchain.now(),
            });
            storage.save();
        }

        BuyNft => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (!storage.paused) throw ErrorCode.ContractPaused;

            val listingEntry = storage.listings.get(msg.nftAddress);
            assert (listingEntry.isFound) throw ErrorCode.ListingNotFound;
            val listing = listingEntry.loadValue();
            val parties = listing.parties.load();

            assert (in.senderAddress != parties.sellerAddress) throw ErrorCode.SellerCannotBuyOwnNft;
            val requiredTotal = listing.price + MIN_TRANSFER_GAS;
            assert (in.valueCoins >= requiredTotal) throw ErrorCode.InsufficientPayment;

            // Checks-Effects-Interactions: remove listing BEFORE sending funds or NFT
            storage.listings.delete(msg.nftAddress);
            storage.save();

            val breakdown = computeSaleBreakdown(listing.price, storage.feeBps, listing.royaltyBps);

            // 1. Platform fee payout
            if (breakdown.platformFee > 0) {
                val feeMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: breakdown.platformFee,
                    dest: storage.feeDestination,
                    body: beginCell().endCell(),
                });
                feeMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
            }

            // 2. Creator royalty payout
            if (breakdown.creatorRoyalty > 0) {
                val royaltyMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: breakdown.creatorRoyalty,
                    dest: parties.creatorAddress,
                    body: beginCell().endCell(),
                });
                royaltyMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
            }

            // 3. Seller net proceeds payout
            if (breakdown.sellerProceeds > 0) {
                val sellerMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: breakdown.sellerProceeds,
                    dest: parties.sellerAddress,
                    body: beginCell().endCell(),
                });
                sellerMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
            }

            // 4. Transfer NFT from marketplace escrow to buyer
            sendNftTransfer(msg.nftAddress, msg.queryId, in.senderAddress, in.senderAddress, MIN_TRANSFER_GAS);

            // 5. Refund any excess payment beyond requiredTotal
            val excess = in.valueCoins - requiredTotal;
            if (excess > EXCESS_REFUND_THRESHOLD) {
                val refundMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: excess,
                    dest: in.senderAddress,
                    body: Excesses { queryId: msg.queryId },
                });
                refundMsg.send(SEND_MODE_IGNORE_ERRORS);
            }
        }

        CancelSale => {
            var storage = lazy TonJamMarketplaceStorage.load();
            val listingEntry = storage.listings.get(msg.nftAddress);
            assert (listingEntry.isFound) throw ErrorCode.ListingNotFound;
            val listing = listingEntry.loadValue();
            val parties = listing.parties.load();
            assert (in.senderAddress == parties.sellerAddress || in.senderAddress == storage.adminAddress) throw ErrorCode.OnlySellerCanCancel;

            storage.listings.delete(msg.nftAddress);
            storage.save();

            sendNftTransfer(msg.nftAddress, msg.queryId, parties.sellerAddress, parties.sellerAddress, MIN_TRANSFER_GAS);
        }

        StartAuction => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (!storage.paused) throw ErrorCode.ContractPaused;
            assert (msg.minBid > 0) throw ErrorCode.InvalidPrice;
            assert (msg.durationSeconds >= DEFAULT_MIN_AUCTION_DURATION) throw ErrorCode.InvalidDuration;

            val existing = storage.auctions.get(msg.nftAddress);
            assert (!existing.isFound) throw ErrorCode.AuctionAlreadyExists;

            val clampedRoyalty = msg.royaltyBps > MAX_CREATOR_ROYALTY_BPS
                ? MAX_CREATOR_ROYALTY_BPS
                : msg.royaltyBps;

            storage.auctions.set(msg.nftAddress, {
                participants: AuctionParticipants {
                    sellerAddress: in.senderAddress,
                    creatorAddress: msg.creatorAddress,
                    highestBidder: null,
                }.toCell(),
                minBid: msg.minBid,
                highestBid: 0,
                royaltyBps: clampedRoyalty,
                endTime: blockchain.now() + msg.durationSeconds,
                resolved: false,
            });
            storage.save();
        }

        PlaceBid => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (!storage.paused) throw ErrorCode.ContractPaused;

            val entry = storage.auctions.get(msg.nftAddress);
            assert (entry.isFound) throw ErrorCode.AuctionNotFound;
            var auction = entry.loadValue();
            var participants = auction.participants.load();

            assert (!auction.resolved) throw ErrorCode.AuctionNotActive;
            assert (blockchain.now() < auction.endTime) throw ErrorCode.AuctionEnded;
            assert (in.senderAddress != participants.sellerAddress) throw ErrorCode.SellerCannotBid;

            val minRequired: coins = auction.highestBid > 0
                ? auction.highestBid + EXCESS_REFUND_THRESHOLD
                : auction.minBid;
            assert (in.valueCoins >= minRequired) throw ErrorCode.BidTooLow;

            val previousBid = auction.highestBid;
            val previousBidder = participants.highestBidder;

            // Update escrow ledger & auction state BEFORE external refund message (CEI)
            if (previousBidder != null && previousBid > 0) {
                storage.totalEscrowGrams -= previousBid;
            }
            storage.totalEscrowGrams += in.valueCoins;

            auction.highestBid = in.valueCoins;
            participants.highestBidder = in.senderAddress;
            auction.participants = participants.toCell();
            if (auction.endTime - blockchain.now() < DEFAULT_AUCTION_EXTENSION_SECONDS) {
                auction.endTime = blockchain.now() + DEFAULT_AUCTION_EXTENSION_SECONDS;
            }
            storage.auctions.set(msg.nftAddress, auction);
            storage.save();

            if (previousBidder != null && previousBid > 0) {
                val outbidRefund = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: previousBid,
                    dest: previousBidder,
                    body: Excesses { queryId: msg.queryId },
                });
                outbidRefund.send(SEND_MODE_IGNORE_ERRORS);
            }
        }

        ResolveAuction => {
            var storage = lazy TonJamMarketplaceStorage.load();
            val entry = storage.auctions.get(msg.nftAddress);
            assert (entry.isFound) throw ErrorCode.AuctionNotFound;
            val auction = entry.loadValue();
            val participants = auction.participants.load();

            assert (!auction.resolved) throw ErrorCode.AuctionNotActive;
            assert (blockchain.now() >= auction.endTime) throw ErrorCode.AuctionStillActive;

            storage.auctions.delete(msg.nftAddress);

            if (participants.highestBidder != null && auction.highestBid > 0) {
                storage.totalEscrowGrams -= auction.highestBid;
                storage.save();

                val breakdown = computeSaleBreakdown(auction.highestBid, storage.feeBps, auction.royaltyBps);

                if (breakdown.platformFee > 0) {
                    val feeMsg = createMessage({
                        bounce: BounceMode.NoBounce,
                        value: breakdown.platformFee,
                        dest: storage.feeDestination,
                        body: beginCell().endCell(),
                    });
                    feeMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
                }

                if (breakdown.creatorRoyalty > 0) {
                    val royaltyMsg = createMessage({
                        bounce: BounceMode.NoBounce,
                        value: breakdown.creatorRoyalty,
                        dest: participants.creatorAddress,
                        body: beginCell().endCell(),
                    });
                    royaltyMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
                }

                if (breakdown.sellerProceeds > 0) {
                    val sellerMsg = createMessage({
                        bounce: BounceMode.NoBounce,
                        value: breakdown.sellerProceeds,
                        dest: participants.sellerAddress,
                        body: beginCell().endCell(),
                    });
                    sellerMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
                }
            } else {
                storage.save();
            }
        }

        SetMarketplacePaused => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            storage.paused = msg.paused;
            storage.save();
        }

        UpdateMarketplaceFee => {
            var storage = lazy TonJamMarketplaceStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            assert (msg.newFeeBps <= MAX_PLATFORM_FEE_BPS) throw ErrorCode.InvalidFeeBps;
            storage.feeBps = msg.newFeeBps;
            storage.feeDestination = msg.newFeeDestination;
            storage.save();
        }

        else => throw 0xffff,
    }
}

fun onBouncedMessage(_in: InMessageBounced) {
    // Keep marketplace escrow accounting consistent on bounced outbound calls
}

get fun get_listing(nftAddress: address): (bool, address?, address?, coins, uint16) {
    val storage = lazy TonJamMarketplaceStorage.load();
    val entry = storage.listings.get(nftAddress);
    if (!entry.isFound) {
        return (false, null, null, 0, 0);
    }
    val l = entry.loadValue();
    val p = l.parties.load();
    return (true, p.sellerAddress, p.creatorAddress, l.price, l.royaltyBps);
}

get fun get_auction(nftAddress: address): (bool, address?, coins, address?, uint32) {
    val storage = lazy TonJamMarketplaceStorage.load();
    val entry = storage.auctions.get(nftAddress);
    if (!entry.isFound) {
        return (false, null, 0, null, 0);
    }
    val a = entry.loadValue();
    val p = a.participants.load();
    return (true, p.sellerAddress, a.highestBid, p.highestBidder, a.endTime);
}

get fun get_marketplace_data(): (address, address, uint16, bool, coins) {
    val storage = lazy TonJamMarketplaceStorage.load();
    return (storage.adminAddress, storage.feeDestination, storage.feeBps, storage.paused, storage.totalEscrowGrams);
}
