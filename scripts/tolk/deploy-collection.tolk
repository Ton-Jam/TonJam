tolk 1.5

import "@acton/build"
import "@acton/emulation/network"
import "@acton/emulation/scripts"
import "@contracts/tolk/types"
import "@wrappers/TonJamCollection.gen"

fun main() {
    val deployer = scripts.wallet("deployer");
    val collection = TonJamCollection.fromStorage({
        adminAddress: deployer.address,
        nextItemIndex: 0,
        content: CollectionContent {
            collectionMetadata: OffchainMetadataReply {
                string: "https://tonjam.app/collection.json",
            }.toCell(),
            commonContent: "https://gateway.pinata.cloud/ipfs/",
        }.toCell(),
        nftItemCode: build("TonJamNFTItem"),
        royaltyParams: RoyaltyParams {
            numerator: 500,
            denominator: 10000,
            royaltyAddress: deployer.address,
        }.toCell(),
        mintPaused: false,
    });

    val txs = collection.deploy(deployer.address, { value: grams("0.15") });
    txs.waitForFirstTransaction();
    assert (scripts.isContractDeployed(collection.address)) throw 901;
}
