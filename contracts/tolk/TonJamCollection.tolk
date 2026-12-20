tolk 1.5

import "@stdlib/strings"
import "errors"
import "fees-management"
import "types"
import "messages"

contract TonJamCollection {
    storage: TonJamCollectionStorage
    incomingMessages: CollectionMessage
}

fun calculateNftItemInit(itemIndex: uint64, collectionAddress: address, nftItemCode: cell): ContractState {
    val uninitializedStorage: NftItemStorage = {
        index: itemIndex,
        collectionAddress,
        ownerAddress: null,
        content: null,
        provenanceAndStaking: null,
    };

    return {
        code: nftItemCode,
        data: uninitializedStorage.toCell(),
    };
}

fun calculateNftItemAddress(itemIndex: uint64, collectionAddress: address, nftItemCode: cell): address {
    val stateInit = calculateNftItemInit(itemIndex, collectionAddress, nftItemCode);
    val deployed: AutoDeployAddress = { stateInit };
    return deployed.calculateAddress();
}

fun deployNftItem(
    itemIndex: uint64,
    nftItemCode: cell,
    attachTonAmount: coins,
    ownerAddress: address,
    forwardAmount: coins,
    content: SnakeString,
    creatorAddress: address,
    royaltyBps: uint16
) {
    val stateInit = calculateNftItemInit(itemIndex, contract.getAddress(), nftItemCode);
    val provenanceCell = NftProvenanceAndStaking {
        originalOwner: ownerAddress,
        creatorAddress,
        royaltyBps,
        isStaked: false,
        stakedAt: 0,
        lockPeriod: 0,
        rewardPerSecondNano: 0,
        lastClaimAt: 0,
    }.toCell();

    val initBody = beginCell()
        .storeAddress(ownerAddress)
        .storeRef(content as unknown as cell)
        .storeRef(provenanceCell)
        .storeCoins(forwardAmount)
        .endCell();

    val deployMsg = createMessage({
        bounce: BounceMode.Only256BitsOfBody,
        value: attachTonAmount,
        dest: {
            stateInit,
        },
        body: initBody,
    });
    deployMsg.send(SEND_MODE_REGULAR);
}

fun onInternalMessage(in: InMessage) {
    if (in.body.isEmpty()) {
        return;
    }

    val msg = lazy CollectionMessage.fromSlice(in.body);

    match (msg) {
        GetRoyaltyParams => {
            val storage = lazy TonJamCollectionStorage.load();
            val params = storage.royaltyParams.load();
            val reply = createMessage({
                bounce: BounceMode.NoBounce,
                value: 0,
                dest: in.senderAddress,
                body: ReportRoyaltyParams {
                    queryId: msg.queryId,
                    numerator: params.numerator,
                    denominator: params.denominator,
                    destination: params.royaltyAddress,
                },
            });
            reply.send(SEND_MODE_CARRY_ALL_REMAINING_MESSAGE_VALUE);
        }

        DeployNft => {
            var storage = lazy TonJamCollectionStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            assert (!storage.mintPaused) throw ErrorCode.MintPaused;
            assert (msg.itemIndex <= storage.nextItemIndex) throw ErrorCode.InvalidIndex;

            val params = msg.initParams.load();
            val royalty = storage.royaltyParams.load();
            val royaltyBps: uint16 = royalty.denominator > 0
                ? mulDivFloor(royalty.numerator, BPS_DENOMINATOR, royalty.denominator) as uint16
                : DEFAULT_PLATFORM_FEE_BPS;

            deployNftItem(
                msg.itemIndex,
                storage.nftItemCode,
                msg.attachTonAmount,
                params.ownerAddress,
                params.forwardAmount,
                params.content,
                royalty.royaltyAddress,
                royaltyBps
            );

            if (msg.itemIndex == storage.nextItemIndex) {
                storage.nextItemIndex += 1;
                storage.save();
            }
        }

        MintNft => {
            var storage = lazy TonJamCollectionStorage.load();
            assert (!storage.mintPaused) throw ErrorCode.MintPaused;
            assert (in.valueCoins >= MIN_MINT_FEE) throw ErrorCode.InsufficientMintFee;

            val royalty = storage.royaltyParams.load();
            val royaltyBps: uint16 = royalty.denominator > 0
                ? mulDivFloor(royalty.numerator, BPS_DENOMINATOR, royalty.denominator) as uint16
                : DEFAULT_PLATFORM_FEE_BPS;

            val itemIndex = storage.nextItemIndex;
            val attachAmount = in.valueCoins > MIN_GRAMS_FOR_STORAGE
                ? in.valueCoins - EXCESS_REFUND_THRESHOLD
                : in.valueCoins;

            deployNftItem(
                itemIndex,
                storage.nftItemCode,
                attachAmount,
                msg.ownerAddress,
                msg.forwardAmount,
                msg.content,
                royalty.royaltyAddress,
                royaltyBps
            );

            storage.nextItemIndex = itemIndex + 1;
            storage.save();
        }

        BatchDeployNfts => {
            var storage = lazy TonJamCollectionStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            assert (!storage.mintPaused) throw ErrorCode.MintPaused;

            val royalty = storage.royaltyParams.load();
            val royaltyBps: uint16 = royalty.denominator > 0
                ? mulDivFloor(royalty.numerator, BPS_DENOMINATOR, royalty.denominator) as uint16
                : DEFAULT_PLATFORM_FEE_BPS;

            var count: uint16 = 0;
            var entry = msg.deployList.findFirst();
            while (entry.isFound) {
                count += 1;
                assert (count <= BATCH_SIZE_LIMIT) throw ErrorCode.InvalidBatchSize;
                val itemIndex = entry.getKey();
                assert (itemIndex <= storage.nextItemIndex) throw ErrorCode.InvalidIndex;

                val params = entry.loadValue().load();
                deployNftItem(
                    itemIndex,
                    storage.nftItemCode,
                    MIN_GRAMS_FOR_STORAGE + params.forwardAmount,
                    params.ownerAddress,
                    params.forwardAmount,
                    params.content,
                    royalty.royaltyAddress,
                    royaltyBps
                );

                if (itemIndex == storage.nextItemIndex) {
                    storage.nextItemIndex += 1;
                }
                entry = msg.deployList.iterateNext(entry);
            }
            storage.save();
        }

        ChangeCollectionAdmin => {
            var storage = lazy TonJamCollectionStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            storage.adminAddress = msg.newAdmin;
            storage.save();
        }

        SetCollectionMintPaused => {
            var storage = lazy TonJamCollectionStorage.load();
            assert (in.senderAddress == storage.adminAddress) throw ErrorCode.OnlyAdmin;
            storage.mintPaused = msg.paused;
            storage.save();
        }

        else => throw 0xffff,
    }
}

fun onBouncedMessage(_in: InMessageBounced) {
    // Preserve remaining balance safely on bounced child item deployments
}

get fun get_collection_data(): (uint64, cell, address) {
    val storage = lazy TonJamCollectionStorage.load();
    val content = storage.content.load();
    return (storage.nextItemIndex, content.collectionMetadata, storage.adminAddress);
}

get fun get_nft_address_by_index(index: uint64): address {
    val storage = lazy TonJamCollectionStorage.load();
    return calculateNftItemAddress(index, contract.getAddress(), storage.nftItemCode);
}

get fun royalty_params(): (uint16, uint16, address) {
    val storage = lazy TonJamCollectionStorage.load();
    val params = storage.royaltyParams.load();
    return (params.numerator, params.denominator, params.royaltyAddress);
}

get fun is_mint_paused(): bool {
    val storage = lazy TonJamCollectionStorage.load();
    return storage.mintPaused;
}

get fun get_nft_content(_index: uint64, individualContent: cell): cell {
    val storage = lazy TonJamCollectionStorage.load();
    val content = storage.content.load();
    return OffchainMetadataReply {
        string: StringBuilder.create()
            .append(content.commonContent)
            .append(individualContent as unknown as string)
            .build(),
    }.toCell();
}
