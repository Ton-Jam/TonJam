tolk 1.5

import "@acton/emulation/network"
import "@acton/emulation/testing"
import "@acton/testing/expect"
import "@contracts/tolk/messages"
import "@contracts/tolk/types"
import "@wrappers/TonJamMarketplace.gen"

get fun `test marketplace computes 500 bps platform fee and royalty splits accurately`() {
    val b = computeSaleBreakdown(grams("10"), 500, 1000);
    expect(b.platformFee).toEqual(grams("0.5"));
    expect(b.creatorRoyalty).toEqual(grams("1"));
    expect(b.sellerProceeds).toEqual(grams("8.5"));
}

get fun `test marketplace creates listing, blocks seller self-buy, and completes buyer purchase`() {
    val admin = testing.treasury("admin");
    val feeDest = testing.treasury("feeDest");
    val seller = testing.treasury("seller");
    val buyer = testing.treasury("buyer");
    val nftContract = testing.treasury("nftContract");

    val marketplace = TonJamMarketplace.fromStorage({
        adminAddress: admin.address,
        feeDestination: feeDest.address,
        feeBps: 500,
        paused: false,
        totalEscrowGrams: 0,
        listings: [],
        auctions: [],
        escrows: [],
    });
    expect(marketplace.deploy(admin.address, { value: grams("1") })).toHaveAllSuccessfulTxs();

    val listPayloadCell = beginCell()
        .storeCoins(grams("2"))
        .storeAddress(seller.address)
        .storeUint(500, 16)
        .endCell();

    val listRes = marketplace.sendOwnershipAssigned(
        nftContract.address,
        1,
        seller.address,
        PayloadInRef { value: listPayloadCell as Cell<RemainingBitsAndRefs> },
        { value: grams("0.1") }
    );
    expect(listRes).toHaveAllSuccessfulTxs();

    val selfBuy = marketplace.sendBuyNft(seller.address, 2, nftContract.address, { value: grams("2.2") });
    expect(selfBuy).toHaveFailedTx({ exitCode: 604 });

    val buyRes = marketplace.sendBuyNft(buyer.address, 3, nftContract.address, { value: grams("2.2") });
    expect(buyRes).toHaveAllSuccessfulTxs();

    val (isListed, _, _, _, _) = marketplace.getListing(nftContract.address);
    expect(isListed).toEqual(false);
}

get fun `test marketplace blocks seller from bidding on own auction and accepts higher outbid`() {
    val admin = testing.treasury("admin");
    val feeDest = testing.treasury("feeDest");
    val seller = testing.treasury("seller");
    val bidder1 = testing.treasury("bidder1");
    val bidder2 = testing.treasury("bidder2");
    val nftContract = testing.treasury("nftContract");

    val t0 = testing.getNow();
    val marketplace = TonJamMarketplace.fromStorage({
        adminAddress: admin.address,
        feeDestination: feeDest.address,
        feeBps: 500,
        paused: false,
        totalEscrowGrams: 0,
        listings: [],
        auctions: [],
        escrows: [],
    });
    expect(marketplace.deploy(admin.address, { value: grams("1") })).toHaveAllSuccessfulTxs();

    val startRes = marketplace.sendStartAuction(
        seller.address,
        10,
        nftContract.address,
        seller.address,
        grams("1"),
        500,
        3600,
        { value: grams("0.1") }
    );
    expect(startRes).toHaveAllSuccessfulTxs();

    val sellerBid = marketplace.sendPlaceBid(seller.address, 11, nftContract.address, { value: grams("1.5") });
    expect(sellerBid).toHaveFailedTx({ exitCode: 612 });

    val bid1 = marketplace.sendPlaceBid(bidder1.address, 12, nftContract.address, { value: grams("1.5") });
    expect(bid1).toHaveAllSuccessfulTxs();

    val bid2 = marketplace.sendPlaceBid(bidder2.address, 13, nftContract.address, { value: grams("2") });
    expect(bid2).toHaveAllSuccessfulTxs();

    testing.setNow(t0 + 4000);
    val resolveRes = marketplace.sendResolveAuction(admin.address, 14, nftContract.address, { value: grams("0.15") });
    expect(resolveRes).toHaveAllSuccessfulTxs();
}

get fun `test marketplace enforces admin pause and fee caps`() {
    val admin = testing.treasury("admin");
    val attacker = testing.treasury("attacker");

    val marketplace = TonJamMarketplace.fromStorage({
        adminAddress: admin.address,
        feeDestination: admin.address,
        feeBps: 500,
        paused: false,
        totalEscrowGrams: 0,
        listings: [],
        auctions: [],
        escrows: [],
    });
    expect(marketplace.deploy(admin.address, { value: grams("1") })).toHaveAllSuccessfulTxs();

    val badFee = marketplace.sendUpdateMarketplaceFee(admin.address, 20, 2500, admin.address, { value: grams("0.05") });
    expect(badFee).toHaveFailedTx({ exitCode: 600 });

    val unauthPause = marketplace.sendSetMarketplacePaused(attacker.address, 21, true, { value: grams("0.05") });
    expect(unauthPause).toHaveFailedTx({ exitCode: 333 });
}
