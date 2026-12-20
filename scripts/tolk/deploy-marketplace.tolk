tolk 1.5

import "@acton/emulation/network"
import "@acton/emulation/scripts"
import "@contracts/tolk/types"
import "@wrappers/TonJamMarketplace.gen"

fun main() {
    val deployer = scripts.wallet("deployer");
    val marketplace = TonJamMarketplace.fromStorage({
        adminAddress: deployer.address,
        feeDestination: deployer.address,
        feeBps: 500,
        paused: false,
        totalEscrowGrams: 0,
        listings: [],
        auctions: [],
        escrows: [],
    });

    val txs = marketplace.deploy(deployer.address, { value: grams("0.15") });
    txs.waitForFirstTransaction();
    assert (scripts.isContractDeployed(marketplace.address)) throw 902;
}
