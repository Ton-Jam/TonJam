tolk 1.5

import "errors"
import "fees-management"
import "types"
import "messages"

contract TonJamNFTItem {
    storage: NftItemStorage
    incomingMessages: NftItemMessage
}

fun onInternalMessage(in: InMessage) {
    var storage = lazy NftItemStorage.load();

    // First initialization message from parent collection
    if (!storage.isInitialized()) {
        assert (in.senderAddress == storage.collectionAddress) throw ErrorCode.OnlyCollection;

        var s = in.body;
        val ownerAddress = s.loadAddress();
        val contentCell = s.loadRef();
        val provenanceCell = s.loadRef() as Cell<NftProvenanceAndStaking>;
        val forwardAmount = s.loadCoins();

        storage.ownerAddress = ownerAddress;
        storage.content = contentCell;
        storage.provenanceAndStaking = provenanceCell;
        storage.save();

        if (forwardAmount > 0) {
            val emptyPayload = beginCell().endCell().beginParse();
            val assignMsg = createMessage({
                bounce: BounceMode.NoBounce,
                value: forwardAmount,
                dest: ownerAddress,
                body: OwnershipAssigned {
                    queryId: 0,
                    prevOwner: storage.collectionAddress,
                    forwardPayload: emptyPayload,
                },
            });
            assignMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
        }
        return;
    }

    if (in.body.isEmpty()) {
        return;
    }

    val currentOwner = storage.ownerAddress!;
    val msg = lazy NftItemMessage.fromSlice(in.body);

    match (msg) {
        GetStaticData => {
            val reply = createMessage({
                bounce: BounceMode.NoBounce,
                value: 0,
                dest: in.senderAddress,
                body: ResponseStaticData {
                    queryId: msg.queryId,
                    index: storage.index as uint256,
                    collection: storage.collectionAddress,
                },
            });
            reply.send(SEND_MODE_CARRY_ALL_REMAINING_MESSAGE_VALUE);
        }

        TransferNft => {
            assert (in.senderAddress == currentOwner) throw ErrorCode.OnlyOwner;
            val prov = storage.provenanceAndStaking!.load();
            assert (!prov.isStaked) throw ErrorCode.NftIsStaked;

            match (msg.forwardPayload) {
                PayloadInRef => {}
                RemainingBitsAndRefs => {}
            }

            val tonBalanceBeforeMsg = contract.getOriginalBalance() - in.valueCoins;
            val storageFee = MIN_GRAMS_FOR_STORAGE - min(tonBalanceBeforeMsg, MIN_GRAMS_FOR_STORAGE);
            val totalReserve = storageFee + MIN_GRAMS_FOR_STORAGE;

            var remain = in.valueCoins - totalReserve;
            if (msg.forwardAmount > 0) {
                remain -= (msg.forwardAmount + in.originalForwardFee);
            }
            assert (remain >= 0) throw ErrorCode.InsufficientForwardAmount;

            storage.ownerAddress = msg.newOwner;
            storage.save();

            if (msg.forwardAmount > 0) {
                val notifyMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: msg.forwardAmount,
                    dest: msg.newOwner,
                    body: OwnershipAssigned {
                        queryId: msg.queryId,
                        prevOwner: currentOwner,
                        forwardPayload: msg.forwardPayload,
                    },
                });
                notifyMsg.send(SEND_MODE_PAY_FEES_SEPARATELY);
            }

            if (msg.responseDestination != null && remain > in.originalForwardFee) {
                val excessMsg = createMessage({
                    bounce: BounceMode.NoBounce,
                    value: remain,
                    dest: msg.responseDestination,
                    body: Excesses { queryId: msg.queryId },
                });
                excessMsg.send(SEND_MODE_IGNORE_ERRORS);
            }
        }

        StakeNft => {
            assert (in.senderAddress == currentOwner) throw ErrorCode.OnlyOwner;
            var prov = storage.provenanceAndStaking!.load();
            assert (!prov.isStaked) throw ErrorCode.NftAlreadyStaked;
            assert (msg.lockPeriod > 0) throw ErrorCode.InvalidLockPeriod;

            val nowTs = blockchain.now();
            prov.isStaked = true;
            prov.stakedAt = nowTs;
            prov.lockPeriod = msg.lockPeriod;
            prov.lastClaimAt = nowTs;
            prov.rewardPerSecondNano = grams("0.00001");
            storage.provenanceAndStaking = prov.toCell();
            storage.save();
        }

        UnstakeNft => {
            assert (in.senderAddress == currentOwner) throw ErrorCode.OnlyOwner;
            var prov = storage.provenanceAndStaking!.load();
            assert (prov.isStaked) throw ErrorCode.NftNotStaked;
            assert (blockchain.now() >= prov.stakedAt + prov.lockPeriod) throw ErrorCode.StakeLockNotExpired;

            prov.isStaked = false;
            prov.stakedAt = 0;
            prov.lockPeriod = 0;
            storage.provenanceAndStaking = prov.toCell();
            storage.save();
        }

        ClaimStakingRewards => {
            assert (in.senderAddress == currentOwner) throw ErrorCode.OnlyOwner;
            var prov = storage.provenanceAndStaking!.load();
            assert (prov.isStaked) throw ErrorCode.NftNotStaked;

            val nowTs = blockchain.now();
            val elapsed = nowTs > prov.lastClaimAt ? (nowTs - prov.lastClaimAt) : 0;
            assert (elapsed > 0) throw ErrorCode.NoRewardsToClaim;

            prov.lastClaimAt = nowTs;
            storage.provenanceAndStaking = prov.toCell();
            storage.save();
        }

        else => throw 0xffff,
    }
}

get fun get_nft_data(): (bool, uint256, address, address?, cell?) {
    val storage = lazy NftItemStorage.load();
    return (
        storage.isInitialized(),
        storage.index as uint256,
        storage.collectionAddress,
        storage.ownerAddress,
        storage.content
    );
}

get fun get_staking_info(): (bool, uint32, uint32, uint32) {
    val storage = lazy NftItemStorage.load();
    if (storage.provenanceAndStaking == null) {
        return (false, 0, 0, 0);
    }
    val prov = storage.provenanceAndStaking.load();
    return (prov.isStaked, prov.stakedAt, prov.lockPeriod, prov.lastClaimAt);
}

get fun get_original_owner(): address? {
    val storage = lazy NftItemStorage.load();
    if (storage.provenanceAndStaking == null) {
        return null;
    }
    val prov = storage.provenanceAndStaking.load();
    return prov.originalOwner;
}
