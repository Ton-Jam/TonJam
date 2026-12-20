tolk 1.5

import "@acton/build"
import "@acton/emulation/network"
import "@acton/emulation/testing"
import "@acton/testing/expect"
import "@contracts/tolk/types"
import "@wrappers/TonJamCollection.gen"
import "@wrappers/TonJamNFTItem.gen"

get fun `test collection mints NFT item and returns accurate collection data`() {
    val admin = testing.treasury("admin");
    val artist = testing.treasury("artist");

    val collContent = CollectionContent {
        collectionMetadata: OffchainMetadataReply {
            string: "https://tonjam.app/collection.json",
        }.toCell(),
        commonContent: "https://gateway.pinata.cloud/ipfs/",
    }.toCell();

    val royaltyCell = RoyaltyParams {
        numerator: 500,
        denominator: 10000,
        royaltyAddress: artist.address,
    }.toCell();

    val collection = TonJamCollection.fromStorage({
        adminAddress: admin.address,
        nextItemIndex: 0,
        content: collContent,
        nftItemCode: build("TonJamNFTItem"),
        royaltyParams: royaltyCell,
        mintPaused: false,
    });
    val deployTxs = collection.deploy(admin.address, { value: grams("1") });
    expect(deployTxs).toHaveAllSuccessfulTxs();

    val mintTxs = collection.sendMintNft(
        artist.address,
        1,
        artist.address,
        grams("0.02"),
        "QmAudioTrackCid123",
        { value: grams("0.2") }
    );
    expect(mintTxs).toHaveAllSuccessfulTxs();

    val (nextIdx, _, _) = collection.getCollectionData();
    expect(nextIdx).toEqual(1);
}

get fun `test NFT item blocks unauthorized transfer from non-owner`() {
    val collection = testing.treasury("collection");
    val owner = testing.treasury("owner");
    val attacker = testing.treasury("attacker");

    val provCell = NftProvenanceAndStaking {
        originalOwner: owner.address,
        creatorAddress: owner.address,
        royaltyBps: 500,
        isStaked: false,
        stakedAt: 0,
        lockPeriod: 0,
        rewardPerSecondNano: 0,
        lastClaimAt: 0,
    }.toCell();

    val nftItem = TonJamNFTItem.fromStorage({
        index: 0,
        collectionAddress: collection.address,
        ownerAddress: owner.address,
        content: OffchainMetadataReply { string: "QmMeta" }.toCell(),
        provenanceAndStaking: provCell,
    });
    val deployTxs = nftItem.deploy(collection.address, { value: grams("0.5") });
    expect(deployTxs).toHaveAllSuccessfulTxs();

    val res = nftItem.sendTransferNft(
        attacker.address,
        1,
        attacker.address,
        attacker.address,
        null,
        0,
        beginCell().endCell().beginParse(),
        { value: grams("0.15") }
    );
    expect(res).toHaveFailedTx({ exitCode: 335 });
}

get fun `test NFT item transfers ownership cleanly to new owner when not staked`() {
    val collection = testing.treasury("collection");
    val owner = testing.treasury("owner");
    val buyer = testing.treasury("buyer");

    val provCell = NftProvenanceAndStaking {
        originalOwner: owner.address,
        creatorAddress: owner.address,
        royaltyBps: 500,
        isStaked: false,
        stakedAt: 0,
        lockPeriod: 0,
        rewardPerSecondNano: 0,
        lastClaimAt: 0,
    }.toCell();

    val nftItem = TonJamNFTItem.fromStorage({
        index: 1,
        collectionAddress: collection.address,
        ownerAddress: owner.address,
        content: OffchainMetadataReply { string: "QmMeta2" }.toCell(),
        provenanceAndStaking: provCell,
    });
    val deployTxs = nftItem.deploy(collection.address, { value: grams("0.5") });
    expect(deployTxs).toHaveAllSuccessfulTxs();

    val res = nftItem.sendTransferNft(
        owner.address,
        2,
        buyer.address,
        owner.address,
        null,
        grams("0.01"),
        beginCell().endCell().beginParse(),
        { value: grams("0.15") }
    );
    expect(res).toHaveAllSuccessfulTxs();

    val (_, _, _, currentOwner, _) = nftItem.getNftData();
    expect(currentOwner).toEqual(buyer.address);
}

get fun `test staked NFT blocks transfers and allows unstake after lock expiration`() {
    val collection = testing.treasury("collection");
    val owner = testing.treasury("owner");
    val buyer = testing.treasury("buyer");

    val t0 = testing.getNow();
    val provCell = NftProvenanceAndStaking {
        originalOwner: owner.address,
        creatorAddress: owner.address,
        royaltyBps: 500,
        isStaked: false,
        stakedAt: 0,
        lockPeriod: 0,
        rewardPerSecondNano: 0,
        lastClaimAt: 0,
    }.toCell();

    val nftItem = TonJamNFTItem.fromStorage({
        index: 2,
        collectionAddress: collection.address,
        ownerAddress: owner.address,
        content: OffchainMetadataReply { string: "QmMeta3" }.toCell(),
        provenanceAndStaking: provCell,
    });
    expect(nftItem.deploy(collection.address, { value: grams("0.5") })).toHaveAllSuccessfulTxs();

    val stakeRes = nftItem.sendStakeNft(owner.address, 10, 86400, { value: grams("0.1") });
    expect(stakeRes).toHaveAllSuccessfulTxs();

    val blockedTransfer = nftItem.sendTransferNft(
        owner.address,
        11,
        buyer.address,
        owner.address,
        null,
        0,
        beginCell().endCell().beginParse(),
        { value: grams("0.15") }
    );
    expect(blockedTransfer).toHaveFailedTx({ exitCode: 502 });

    val earlyUnstake = nftItem.sendUnstakeNft(owner.address, 12, { value: grams("0.1") });
    expect(earlyUnstake).toHaveFailedTx({ exitCode: 503 });

    testing.setNow(t0 + 90000);
    val lateUnstake = nftItem.sendUnstakeNft(owner.address, 13, { value: grams("0.1") });
    expect(lateUnstake).toHaveAllSuccessfulTxs();
}

get fun `test collection blocks minting when paused by admin`() {
    val admin = testing.treasury("admin");
    val artist = testing.treasury("artist");

    val collection = TonJamCollection.fromStorage({
        adminAddress: admin.address,
        nextItemIndex: 0,
        content: CollectionContent {
            collectionMetadata: OffchainMetadataReply { string: "https://tonjam.app/c.json" }.toCell(),
            commonContent: "https://gateway.pinata.cloud/ipfs/",
        }.toCell(),
        nftItemCode: build("TonJamNFTItem"),
        royaltyParams: RoyaltyParams {
            numerator: 500,
            denominator: 10000,
            royaltyAddress: admin.address,
        }.toCell(),
        mintPaused: false,
    });
    expect(collection.deploy(admin.address, { value: grams("1") })).toHaveAllSuccessfulTxs();

    val pauseRes = collection.sendSetCollectionMintPaused(admin.address, 20, true, { value: grams("0.05") });
    expect(pauseRes).toHaveAllSuccessfulTxs();

    val blockedMint = collection.sendMintNft(
        artist.address,
        21,
        artist.address,
        grams("0.02"),
        "QmBlocked",
        { value: grams("0.2") }
    );
    expect(blockedMint).toHaveFailedTx({ exitCode: 337 });
}

get fun `test collection royalty params getter returns configured 500 bps`() {
    val admin = testing.treasury("admin");
    val collection = TonJamCollection.fromStorage({
        adminAddress: admin.address,
        nextItemIndex: 0,
        content: CollectionContent {
            collectionMetadata: OffchainMetadataReply { string: "https://tonjam.app/c.json" }.toCell(),
            commonContent: "https://gateway.pinata.cloud/ipfs/",
        }.toCell(),
        nftItemCode: build("TonJamNFTItem"),
        royaltyParams: RoyaltyParams {
            numerator: 500,
            denominator: 10000,
            royaltyAddress: admin.address,
        }.toCell(),
        mintPaused: false,
    });
    expect(collection.deploy(admin.address, { value: grams("1") })).toHaveAllSuccessfulTxs();

    val (num, den, _) = collection.royaltyParams();
    expect(num).toEqual(500);
    expect(den).toEqual(10000);
}
