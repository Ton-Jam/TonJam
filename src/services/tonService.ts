import { TonConnectUI } from '@tonconnect/ui-react';
import {
  Address,
  beginCell,
  Cell,
  Dictionary,
  storeStateInit,
  toNano,
} from '@ton/core';
import { TonClient } from '@ton/ton';
import { TonJamCollection } from '../contracts/tolk/TonJamCollection.gen';
import { TonJamNFTItem } from '../contracts/tolk/TonJamNFTItem.gen';
import { TonJamMarketplace } from '../contracts/tolk/TonJamMarketplace.gen';
import {
  TON_NETWORK_MODE,
  ACTIVE_TON_CONFIG,
  TON_MAINNET_CONFIG,
  TON_TESTNET_CONFIG,
  PARTNERSHIP_TREASURY_TESTNET,
  PARTNERSHIP_TREASURY_MAINNET,
  MAINNET_ENDPOINT,
  TESTNET_ENDPOINT,
  getActiveTonNetwork,
  resolveTonNetwork,
  getTonConfig,
  verifyChainMatchesNetwork,
  validateTonAddressForNetwork,
  validateMainnetAddress,
  validateTestnetAddress,
  assertTestnetMode,
  rejectMainnetChain,
  isMainnetChainId,
  isTestnetChainId,
  type TonNetwork,
} from '../lib/tonConfig';
import {
  PLATFORM_FEE_BPS,
  parseTonToNanotons,
  calculateSecondarySaleBreakdown,
} from '../lib/fees';
import { auth } from '../lib/firebase';

export type { TonNetwork };
export {
  getActiveTonNetwork,
  resolveTonNetwork,
  getTonConfig,
  TON_NETWORK_MODE,
  ACTIVE_TON_CONFIG,
  TON_MAINNET_CONFIG,
  TON_TESTNET_CONFIG,
  PARTNERSHIP_TREASURY_TESTNET,
  PARTNERSHIP_TREASURY_MAINNET,
  MAINNET_ENDPOINT,
  TESTNET_ENDPOINT,
  verifyChainMatchesNetwork,
  validateTonAddressForNetwork,
  validateMainnetAddress,
  validateTestnetAddress,
  assertTestnetMode,
  rejectMainnetChain,
  isMainnetChainId,
  isTestnetChainId,
};

export const PARTNERSHIP_TREASURY_ADDRESS = ACTIVE_TON_CONFIG.treasuryAddress;
export const TONJAM_COLLECTION_ADDRESS = ACTIVE_TON_CONFIG.collectionAddress;
export const TONJAM_MARKETPLACE_ADDRESS = ACTIVE_TON_CONFIG.marketplaceAddress;

export const getActiveTreasuryAddress = (
  network: TonNetwork = getActiveTonNetwork()
): string => getTonConfig(network).treasuryAddress;

export const getActiveCollectionAddress = (
  network: TonNetwork = getActiveTonNetwork()
): string => getTonConfig(network).collectionAddress;

export const getActiveMarketplaceAddress = (
  network: TonNetwork = getActiveTonNetwork()
): string => getTonConfig(network).marketplaceAddress;

const TONCENTER_API_KEY =
  (typeof process !== 'undefined' ? process.env?.TONCENTER_API_KEY : '') ||
  (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_TONCENTER_API_KEY : '') ||
  '';

export const verifyWalletNetwork = (
  tonConnectUI: TonConnectUI,
  expectedNetwork: string = getActiveTonNetwork()
) => {
  const targetNetwork = resolveTonNetwork(expectedNetwork);
  const wallet = tonConnectUI?.wallet || (tonConnectUI as any)?.connector?.wallet;
  if (!wallet) return;
  const rawChain = wallet.account?.chain;
  verifyChainMatchesNetwork(rawChain, targetNetwork);
};

export const extractTxHashFromBoc = (boc?: string): string => {
  if (!boc) {
    throw new Error('Transaction execution did not return a valid BOC payload from wallet.');
  }
  try {
    const cell = Cell.fromBase64(boc);
    const hash = cell.hash().toString('hex');
    if (!hash) throw new Error('Computed transaction hash is empty');
    return hash;
  } catch (err: any) {
    console.error('Failed to parse transaction BOC:', err);
    throw new Error(
      `Unable to extract transaction hash from wallet BOC: ${err?.message || String(err)}`
    );
  }
};

export const sendTransactionSafe = async (
  tonConnectUI: TonConnectUI,
  transaction: any,
  expectedNetwork: TonNetwork = getActiveTonNetwork()
) => {
  const targetNetwork = resolveTonNetwork(expectedNetwork);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';

  const isConnected = Boolean(
    tonConnectUI &&
      tonConnectUI.connected &&
      (tonConnectUI.wallet || (tonConnectUI as any).connector?.wallet)
  );

  if (!isConnected) {
    try {
      tonConnectUI?.openModal?.();
    } catch (e) {
      console.warn('Failed to open TON Connect modal:', e);
    }
    throw new Error(`Wallet is not connected. Please connect your ${netLabel} wallet to send transactions.`);
  }

  verifyWalletNetwork(tonConnectUI, targetNetwork);

  try {
    return await tonConnectUI.sendTransaction(transaction);
  } catch (error: any) {
    const errorStr = (error?.message || error?.name || String(error) || '').toLowerCase();
    if (
      errorStr.includes('walletnotconnected') ||
      errorStr.includes('_walletnotconnectederror') ||
      errorStr.includes('wallet is not connected') ||
      errorStr.includes('not connected') ||
      !tonConnectUI.connected
    ) {
      try {
        tonConnectUI?.openModal?.();
      } catch {}
      throw new Error(`Wallet is not connected. Please connect your ${netLabel} wallet to send transactions.`);
    }
    throw error;
  }
};

export const validateTonAddress = (
  address: string,
  network: string = getActiveTonNetwork()
): boolean => {
  const targetNetwork = resolveTonNetwork(network);
  return validateTonAddressForNetwork(address, targetNetwork);
};

export const getTonEndpoint = (network: string = getActiveTonNetwork()): string => {
  const targetNetwork = resolveTonNetwork(network);
  return getTonConfig(targetNetwork).endpoint;
};

export const TON_ENDPOINT = getTonEndpoint(getActiveTonNetwork());

export const getTonViewerUrl = (
  addressOrTx: string,
  isTx = false,
  network: string = getActiveTonNetwork()
): string => {
  const targetNetwork = resolveTonNetwork(network);
  const baseUrl = getTonConfig(targetNetwork).explorerUrl;
  const clean = encodeURIComponent(addressOrTx.trim());
  if (isTx) {
    return `${baseUrl}/transaction/${clean}`;
  }
  return `${baseUrl}/${clean}`;
};

export const getTonScanUrl = (
  addressOrTx: string,
  isTx = false,
  network: string = getActiveTonNetwork()
): string => {
  const targetNetwork = resolveTonNetwork(network);
  const baseUrl = getTonConfig(targetNetwork).scanUrl;
  const clean = encodeURIComponent(addressOrTx.trim());
  if (isTx) {
    return `${baseUrl}/tx/${clean}`;
  }
  return `${baseUrl}/address/${clean}`;
};

export const getJettonBalance = async (
  walletAddress: string,
  jettonMasterAddress: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<number> => {
  try {
    if (!walletAddress || !jettonMasterAddress) return 0;
    const targetNetwork = resolveTonNetwork(network);

    const client = new TonClient({
      endpoint: getTonEndpoint(targetNetwork),
      apiKey: TONCENTER_API_KEY || undefined,
    });

    const userAddress = Address.parse(walletAddress);
    const masterAddress = Address.parse(jettonMasterAddress);

    try {
      const response = await client.runMethod(masterAddress, 'get_wallet_address', [
        { type: 'slice', cell: beginCell().storeAddress(userAddress).endCell() } as any,
      ]);

      const jettonWalletAddress = response.stack.readAddress();
      const walletData = await client.runMethod(jettonWalletAddress, 'get_wallet_data');
      const balance = walletData.stack.readBigNumber();
      return Number(balance) / 10 ** 9;
    } catch (e) {
      console.warn('[tonService] Jetton contract read returned empty or uninitialized:', e);
      return 0;
    }
  } catch (error) {
    console.warn('[tonService] Error fetching Jetton balance:', error);
    return 0;
  }
};

export const getTonBalance = async (
  walletAddress: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<number> => {
  try {
    const targetNetwork = resolveTonNetwork(network);
    if (!walletAddress || typeof walletAddress !== 'string') return 0;

    let parsedAddress: Address;
    try {
      parsedAddress = Address.parse(walletAddress);
    } catch {
      return 0;
    }

    const client = new TonClient({
      endpoint: getTonEndpoint(targetNetwork),
      apiKey: TONCENTER_API_KEY || undefined,
    });

    const balance = await client.getBalance(parsedAddress);
    const nano = BigInt(balance.toString());
    return Number(nano) / 1e9;
  } catch (error) {
    console.warn('[tonService] Error fetching balance from TON RPC:', error);
    return 0;
  }
};

export const checkNFTOwnership = async (
  walletAddress: string,
  collectionAddress: string,
  nftItemIndex?: number,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  try {
    if (!walletAddress || !collectionAddress) return false;
    const targetNetwork = resolveTonNetwork(network);
    const userAddr = Address.parse(walletAddress);
    const collAddr = Address.parse(collectionAddress);

    const client = new TonClient({
      endpoint: getTonEndpoint(targetNetwork),
      apiKey: TONCENTER_API_KEY || undefined,
    });

    if (nftItemIndex !== undefined) {
      const itemAddrRes = await client.runMethod(collAddr, 'get_nft_address_by_index', [
        { type: 'int', value: BigInt(nftItemIndex) } as any,
      ]);
      const itemAddress = itemAddrRes.stack.readAddress();
      const itemData = await client.runMethod(itemAddress, 'get_nft_data');
      itemData.stack.readBigNumber(); // init
      itemData.stack.readBigNumber(); // index
      itemData.stack.readAddress(); // collection_address
      const ownerAddress = itemData.stack.readAddress();
      return ownerAddress.equals(userAddr);
    }

    return false;
  } catch (error) {
    console.warn('[tonService] On-chain NFT ownership check returned false:', error);
    return false;
  }
};

export const listNFTOnMarketplace = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  price: string,
  marketplaceAddress?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const mktAddr = (marketplaceAddress || getActiveMarketplaceAddress(targetNetwork) || '').trim();

  if (!mktAddr || !validateTonAddress(mktAddr, targetNetwork)) {
    throw new Error(`TonJam Marketplace contract is not configured or deployed on ${netLabel}.`);
  }
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(`Invalid ${netLabel} NFT contract address provided for listing.`);
  }

  const priceInNanotons = parseTonToNanotons(price);
  if (priceInNanotons <= 0n) {
    throw new Error('Listing price must be greater than 0 Gram.');
  }

  const forwardPayload = beginCell().storeCoins(priceInNanotons).endCell();

  const body = TonJamNFTItem.createCellOfTransferNft({
    queryId: 0n,
    newOwner: Address.parse(mktAddr),
    responseDestination: Address.parse(mktAddr),
    customPayload: null,
    forwardAmount: toNano('0.05'),
    forwardPayload: {
      $: 'PayloadInRef',
      value: { ref: forwardPayload.beginParse() },
    },
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: nftAddress,
        amount: toNano('0.1').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

export const buyNFTFromMarketplace = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  price: string,
  marketplaceAddress?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const mktAddr = (marketplaceAddress || getActiveMarketplaceAddress(targetNetwork) || '').trim();

  if (!mktAddr || !validateTonAddress(mktAddr, targetNetwork)) {
    throw new Error(`TonJam Marketplace contract is not configured or deployed on ${netLabel}.`);
  }
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(`Invalid ${netLabel} NFT contract address provided for purchase.`);
  }

  const priceInNanotons = parseTonToNanotons(price);
  if (priceInNanotons <= 0n) {
    throw new Error('Purchase price must be positive.');
  }

  // Matches TonJamMarketplace.tolk: buyer attaches listing price + gas buffer
  const totalAmount = priceInNanotons + toNano('0.08');

  const body = TonJamMarketplace.createCellOfBuyNft({
    queryId: 0n,
    nftAddress: Address.parse(nftAddress),
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: mktAddr,
        amount: totalAmount.toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

/**
 * Direct purchase on TON with standardized 5% platform fee + optional creator royalty split.
 * Total attached across messages === gross price in nanograms.
 */
export const buyNFT = async (
  tonConnectUI: TonConnectUI,
  ownerAddress: string,
  price: string,
  _nftTitle: string,
  _royaltySplits: any[] = [],
  creatorAddress?: string,
  royaltyBps?: number,
  network: TonNetwork = getActiveTonNetwork()
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const treasuryAddress = getActiveTreasuryAddress(targetNetwork);

  if (!ownerAddress || !validateTonAddress(ownerAddress, targetNetwork)) {
    throw new Error(`Invalid ${netLabel} NFT seller wallet address for purchase.`);
  }

  const grossNanotons = parseTonToNanotons(price);
  if (grossNanotons <= 0n) {
    throw new Error('NFT purchase price must be greater than 0 Gram.');
  }

  const hasSeparateCreator =
    Boolean(creatorAddress && validateTonAddress(creatorAddress, targetNetwork)) &&
    Address.parse(creatorAddress!).toRawString() !== Address.parse(ownerAddress).toRawString();

  const breakdown = calculateSecondarySaleBreakdown(
    grossNanotons,
    hasSeparateCreator ? royaltyBps : 0
  );

  const messages: { address: string; amount: string }[] = [
    {
      address: ownerAddress,
      amount: breakdown.sellerProceedsNanotons.toString(),
    },
  ];

  if (breakdown.platformFeeNanotons > 0n) {
    messages.push({
      address: treasuryAddress,
      amount: breakdown.platformFeeNanotons.toString(),
    });
  }

  if (hasSeparateCreator && creatorAddress && breakdown.creatorRoyaltyNanotons > 0n) {
    messages.push({
      address: creatorAddress,
      amount: breakdown.creatorRoyaltyNanotons.toString(),
    });
  }

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages,
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

export const cancelNFTListing = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  marketplaceAddress?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const mktAddr = (marketplaceAddress || getActiveMarketplaceAddress(targetNetwork) || '').trim();

  if (!mktAddr || !validateTonAddress(mktAddr, targetNetwork)) {
    throw new Error(`TonJam Marketplace contract is not configured or deployed on ${netLabel}.`);
  }
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(`Invalid ${netLabel} NFT contract address provided for cancelling listing.`);
  }

  const body = TonJamMarketplace.createCellOfCancelSale({
    queryId: 0n,
    nftAddress: Address.parse(nftAddress),
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: mktAddr,
        amount: toNano('0.05').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

export interface MintTonNftOptions {
  collectionAddress?: string;
  network?: TonNetwork;
  gasAmountTon?: string;
  forwardAmountTon?: string;
}

export const mintTonJamNFT = async (
  tonConnectUI: TonConnectUI,
  receiverAddress: string,
  metadataUrl: string,
  options?: MintTonNftOptions
): Promise<string> => {
  if (!receiverAddress || !metadataUrl) {
    throw new Error('Receiver address and metadata URL are required for NFT minting');
  }

  const targetNetwork = resolveTonNetwork(options?.network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const collAddress = (
    options?.collectionAddress || getActiveCollectionAddress(targetNetwork) || ''
  ).trim();

  if (!collAddress || !validateTonAddress(collAddress, targetNetwork)) {
    throw new Error(
      `TonJam Collection contract address is invalid or not configured for ${netLabel} (${getTonConfig(targetNetwork).chainId}).`
    );
  }

  let parsedReceiver: Address;
  try {
    parsedReceiver = Address.parse(receiverAddress);
  } catch {
    try {
      parsedReceiver = Address.parseRaw(receiverAddress);
    } catch {
      throw new Error('Invalid receiver wallet address format');
    }
  }

  const body = TonJamCollection.createCellOfMintNft({
    queryId: BigInt(Date.now()),
    ownerAddress: parsedReceiver,
    forwardAmount: toNano(options?.forwardAmountTon || '0.02'),
    content: metadataUrl,
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: collAddress,
        amount: toNano(options?.gasAmountTon || '0.1').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

export const mintNFT = async (tonConnectUI: TonConnectUI, metadata: any): Promise<boolean> => {
  const receiver = metadata.receiverAddress || metadata.artistWallet || metadata.owner;
  const metadataUrl = metadata.metadataUrl || metadata.ipfsUrl || '';
  if (!receiver || !metadataUrl) {
    throw new Error('Recipient address and metadata URL required for minting');
  }
  const res = await mintTonJamNFT(tonConnectUI, receiver, metadataUrl, {
    network: metadata.network,
    collectionAddress: metadata.collectionAddress,
  });
  return Boolean(res);
};

export const placeBid = async (
  tonConnectUI: TonConnectUI,
  contractAddress: string,
  amount: string,
  network: TonNetwork = getActiveTonNetwork(),
  nftAddress?: string
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const destAddress = (contractAddress || getActiveMarketplaceAddress(targetNetwork) || '').trim();
  if (!destAddress || !validateTonAddress(destAddress, targetNetwork)) {
    throw new Error(`Valid ${netLabel} auction or marketplace address is required for bidding.`);
  }

  const bidNanotons = parseTonToNanotons(amount);
  if (bidNanotons <= 0n) {
    throw new Error('Bid amount must be greater than 0 Gram.');
  }

  const payload =
    nftAddress && validateTonAddress(nftAddress, targetNetwork)
      ? TonJamMarketplace.createCellOfPlaceBid({
          queryId: BigInt(Date.now()),
          nftAddress: Address.parse(nftAddress),
        })
          .toBoc()
          .toString('base64')
      : undefined;

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: destAddress,
        amount: bidNanotons.toString(),
        ...(payload ? { payload } : {}),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return extractTxHashFromBoc(result.boc);
};

export const acceptBid = async (
  tonConnectUI: TonConnectUI,
  contractAddress: string,
  network: TonNetwork = getActiveTonNetwork(),
  nftAddress?: string
): Promise<{ boc: string; txHash: string }> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  if (!contractAddress || !validateTonAddress(contractAddress, targetNetwork)) {
    throw new Error(
      `Valid ${netLabel} auction or settlement contract address is required to accept bids on-chain.`
    );
  }

  const payload =
    nftAddress && validateTonAddress(nftAddress, targetNetwork)
      ? TonJamMarketplace.createCellOfResolveAuction({
          queryId: BigInt(Date.now()),
          nftAddress: Address.parse(nftAddress),
        })
          .toBoc()
          .toString('base64')
      : undefined;

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: contractAddress,
        amount: toNano('0.08').toString(),
        ...(payload ? { payload } : {}),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  const txHash = extractTxHashFromBoc(result.boc);
  return { boc: result.boc, txHash };
};

export const depositTON = async (
  tonConnectUI: TonConnectUI,
  amount: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: getActiveTreasuryAddress(targetNetwork),
        amount: nanotons.toString(),
        payload: 'te6cckEBAQEAAgAAAEQ=',
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export const purchaseJAM = async (
  tonConnectUI: TonConnectUI,
  amount: string,
  _jamAmount: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: getActiveTreasuryAddress(targetNetwork),
        amount: nanotons.toString(),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export interface DeployTonCollectionOptions {
  network?: TonNetwork;
  royaltyNumerator?: number;
  gasAmountTon?: string;
  commonContentBaseUrl?: string;
}

export const deployTonJamCollection = async (
  tonConnectUI: TonConnectUI,
  ownerAddress: string,
  metadataUrl: string = typeof window !== 'undefined'
    ? `${window.location.origin}/collection.json`
    : 'https://tonjam.app/collection.json',
  options?: DeployTonCollectionOptions
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(options?.network);
  const owner = Address.parse(ownerAddress);
  const royaltyBps = BigInt(
    Math.max(0, Math.min(1500, Math.round(options?.royaltyNumerator ?? PLATFORM_FEE_BPS)))
  );

  const collectionMetadata = beginCell().storeUint(0x01, 8).storeStringTail(metadataUrl).endCell();

  const col = TonJamCollection.fromStorage({
    adminAddress: owner,
    nextItemIndex: 0n,
    content: {
      ref: {
        $: 'CollectionContent',
        collectionMetadata,
        commonContent: options?.commonContentBaseUrl || 'https://gateway.pinata.cloud/ipfs/',
      },
    },
    nftItemCode: TonJamNFTItem.CodeCell,
    royaltyParams: {
      ref: {
        $: 'RoyaltyParams',
        numerator: royaltyBps,
        denominator: 10000n,
        royaltyAddress: owner,
      },
    },
    mintPaused: false,
  });

  const address = col.address.toString({
    testOnly: targetNetwork === 'testnet',
    bounceable: true,
  });

  const stateInitCell = beginCell()
    .store(
      storeStateInit({
        code: col.init!.code,
        data: col.init!.data,
        special: null,
        libraries: null,
      })
    )
    .endCell();

  const deployTransaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address,
        amount: toNano(options?.gasAmountTon || '0.15').toString(),
        stateInit: stateInitCell.toBoc().toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, deployTransaction, targetNetwork);

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tonjam_collection_address', address);
  }
  return address;
};

export const deployTonJamMarketplace = async (
  tonConnectUI: TonConnectUI,
  ownerAddress: string,
  feeDestinationAddress?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<string> => {
  const targetNetwork = resolveTonNetwork(network);
  const owner = Address.parse(ownerAddress);
  const feeDestination = Address.parse(feeDestinationAddress || getActiveTreasuryAddress(targetNetwork));
  const feePercentage = BigInt(PLATFORM_FEE_BPS); // 500 bps = 5%

  const marketplace = TonJamMarketplace.fromStorage({
    adminAddress: owner,
    feeDestination,
    feeBps: feePercentage,
    paused: false,
    totalEscrowGrams: 0n,
    listings: Dictionary.empty(),
    auctions: Dictionary.empty(),
    escrows: Dictionary.empty(),
  });

  const address = marketplace.address.toString({
    testOnly: targetNetwork === 'testnet',
    bounceable: true,
  });

  const stateInitCell = beginCell()
    .store(
      storeStateInit({
        code: marketplace.init!.code,
        data: marketplace.init!.data,
        special: null,
        libraries: null,
      })
    )
    .endCell();

  const deployTransaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address,
        amount: toNano('0.15').toString(),
        stateInit: stateInitCell.toBoc().toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, deployTransaction, targetNetwork);

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tonjam_marketplace_address', address);
  }
  return address;
};

export const subscribePremium = async (
  tonConnectUI: TonConnectUI,
  amount: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: getActiveTreasuryAddress(targetNetwork),
        amount: nanotons.toString(),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export const getEstimatedGasFee = async (): Promise<number> => {
  return 0.05;
};

export const simulateTransaction = async (
  transaction: any,
  network: TonNetwork = getActiveTonNetwork()
): Promise<{ success: boolean; message: string }> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  try {
    const validMessages = Array.isArray(transaction?.messages) && transaction.messages.length > 0;
    const allAddressesValid =
      validMessages &&
      transaction.messages.every((m: any) => Boolean(m?.address && m?.amount));
    return {
      success: Boolean(allAddressesValid),
      message: allAddressesValid
        ? `Transaction payload verified and ready to sign on ${netLabel}.`
        : 'Invalid transaction payload: missing destination address or amount.',
    };
  } catch {
    return { success: false, message: 'Transaction verification error.' };
  }
};

export interface ServerVerifyTransactionParams {
  txHash: string;
  recipientAddress: string;
  senderAddress?: string;
  expectedNanotons?: string;
  paymentReference?: string;
  referenceId?: string;
  network?: TonNetwork;
}

export interface ServerVerifyTransactionResult {
  verified: boolean;
  status: 'created' | 'pending' | 'confirmed' | 'failed' | 'expired';
  txHash?: string;
  chainId?: number;
  network?: TonNetwork;
  message?: string;
}

export const verifyTonTransactionOnServer = async (
  params: ServerVerifyTransactionParams
): Promise<ServerVerifyTransactionResult> => {
  const targetNetwork = resolveTonNetwork(params.network);
  const config = getTonConfig(targetNetwork);
  const idToken = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch('/api/ton/verify-transaction', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({
      ...params,
      network: targetNetwork,
      chainId: config.chainId,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      verified: false,
      status: data?.status || 'failed',
      message: data?.error || data?.message || 'Server transaction verification failed.',
    };
  }
  return data as ServerVerifyTransactionResult;
};

export const monitorTransaction = async (
  txId: string,
  onStatusChange: (status: 'pending' | 'confirming' | 'success' | 'failed') => void,
  address?: string,
  maxAttempts: number = 10,
  intervalMs: number = 3000,
  expectedParams?: {
    senderAddress?: string;
    expectedNanotons?: string;
    paymentReference?: string;
    network?: TonNetwork;
  }
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(expectedParams?.network);
  try {
    onStatusChange('pending');

    if (!txId || !txId.trim()) {
      onStatusChange('failed');
      return false;
    }

    onStatusChange('confirming');

    if (address && typeof fetch === 'function' && auth.currentUser) {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const result = await verifyTonTransactionOnServer({
          txHash: txId,
          recipientAddress: address,
          senderAddress: expectedParams?.senderAddress,
          expectedNanotons: expectedParams?.expectedNanotons,
          paymentReference: expectedParams?.paymentReference,
          network: targetNetwork,
        });

        if (result.verified && result.status === 'confirmed') {
          onStatusChange('success');
          return true;
        }
        if (result.status === 'failed' || result.status === 'expired') {
          onStatusChange('failed');
          return false;
        }
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, intervalMs));
        }
      }
      onStatusChange('failed');
      return false;
    }

    if (!address) {
      onStatusChange('failed');
      return false;
    }

    const client = new TonClient({
      endpoint: getTonEndpoint(targetNetwork),
      apiKey: TONCENTER_API_KEY || undefined,
    });
    const parsedAddress = Address.parse(address);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const txs = await client.getTransactions(parsedAddress, { limit: 15 });
      if (txs && txs.length > 0) {
        const matched = txs.find((tx) => {
          const hashHex = tx.hash().toString('hex');
          const aborted = Boolean((tx.description as any)?.aborted);
          return !aborted && hashHex === txId;
        });
        if (matched) {
          onStatusChange('success');
          return true;
        }
      }
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }

    onStatusChange('failed');
    return false;
  } catch (error) {
    console.error('Monitor transaction error:', error);
    onStatusChange('failed');
    return false;
  }
};

export const waitForTransactionConfirmation = async (
  address: string,
  maxWaitMs: number = 30000,
  pollIntervalMs: number = 3000,
  expectedTxHash?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const startTime = Date.now();
  const client = new TonClient({
    endpoint: getTonEndpoint(targetNetwork),
    apiKey: TONCENTER_API_KEY || undefined,
  });

  try {
    const parsedAddress = Address.parse(address);
    while (Date.now() - startTime < maxWaitMs) {
      try {
        const txs = await client.getTransactions(parsedAddress, { limit: 10 });
        if (txs && txs.length > 0) {
          const matched = txs.find((tx) => {
            if ((tx.description as any)?.aborted) return false;
            if (expectedTxHash) {
              return tx.hash().toString('hex') === expectedTxHash;
            }
            const now = Math.floor(Date.now() / 1000);
            return now - tx.now < 120;
          });
          if (matched) return true;
        }
      } catch (err) {
        console.warn('[tonService] Transaction polling retry:', err);
      }
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }
  } catch (err) {
    console.error('[tonService] waitForTransactionConfirmation error:', err);
  }
  return false;
};

export interface TonTxConfirmationUpdate {
  phase: 'polling' | 'confirmed' | 'timeout';
  attempt: number;
  maxAttempts: number;
  elapsedMs: number;
  confirmedTxHash?: string;
  blockTime?: number;
}

export const confirmTonTransaction = async (
  targetAddress: string,
  expectedTxHash: string,
  network: TonNetwork = getActiveTonNetwork(),
  options?: {
    maxAttempts?: number;
    pollIntervalMs?: number;
    onUpdate?: (update: TonTxConfirmationUpdate) => void;
    signal?: AbortSignal;
  }
): Promise<TonTxConfirmationUpdate> => {
  const targetNetwork = resolveTonNetwork(network);
  const maxAttempts = options?.maxAttempts ?? 6;
  const pollIntervalMs = options?.pollIntervalMs ?? 2000;
  const startMs = Date.now();

  let parsedAddress: Address | null = null;
  try {
    if (targetAddress) {
      parsedAddress = Address.parse(targetAddress);
    }
  } catch {
    parsedAddress = null;
  }

  if (!parsedAddress || !expectedTxHash) {
    const immediate: TonTxConfirmationUpdate = {
      phase: 'timeout',
      attempt: 1,
      maxAttempts,
      elapsedMs: Date.now() - startMs,
    };
    options?.onUpdate?.(immediate);
    return immediate;
  }

  const client = new TonClient({
    endpoint: getTonEndpoint(targetNetwork),
    apiKey: TONCENTER_API_KEY || undefined,
  });

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (options?.signal?.aborted) {
      break;
    }

    const pollingState: TonTxConfirmationUpdate = {
      phase: 'polling',
      attempt,
      maxAttempts,
      elapsedMs: Date.now() - startMs,
    };
    options?.onUpdate?.(pollingState);

    try {
      const txs = await client.getTransactions(parsedAddress, { limit: 15 });
      if (txs && txs.length > 0) {
        const matched = txs.find((tx) => {
          if ((tx.description as any)?.aborted) return false;
          const hashHex = tx.hash().toString('hex');
          return hashHex === expectedTxHash;
        });

        if (matched) {
          const confirmed: TonTxConfirmationUpdate = {
            phase: 'confirmed',
            attempt,
            maxAttempts,
            elapsedMs: Date.now() - startMs,
            confirmedTxHash: matched.hash().toString('hex'),
            blockTime: matched.now,
          };
          options?.onUpdate?.(confirmed);
          return confirmed;
        }
      }
    } catch (err) {
      console.warn('[tonService] TON confirmation poll warning:', err);
    }

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }
  }

  const timedOut: TonTxConfirmationUpdate = {
    phase: 'timeout',
    attempt: maxAttempts,
    maxAttempts,
    elapsedMs: Date.now() - startMs,
  };
  options?.onUpdate?.(timedOut);
  return timedOut;
};

export const getTonPrice = async (): Promise<number> => {
  return 5.12;
};

export const stakeMusicNFT = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  lockPeriodDays: number = 30,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(`A valid, deployed ${netLabel} Music NFT contract address is required for staking.`);
  }

  const lockPeriodSeconds = BigInt(Math.max(1, Math.floor(lockPeriodDays * 86400)));
  const body = TonJamNFTItem.createCellOfStakeNft({
    queryId: BigInt(Date.now()),
    lockPeriod: lockPeriodSeconds,
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: nftAddress,
        amount: toNano('0.05').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export const unstakeMusicNFT = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(`A valid, deployed ${netLabel} Music NFT contract address is required for unstaking.`);
  }

  const body = TonJamNFTItem.createCellOfUnstakeNft({
    queryId: BigInt(Date.now()),
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: nftAddress,
        amount: toNano('0.05').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export const claimNFTStakingRewards = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<boolean> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  if (!nftAddress || !validateTonAddress(nftAddress, targetNetwork)) {
    throw new Error(
      `A valid, deployed ${netLabel} Music NFT contract address is required for claiming rewards.`
    );
  }

  const body = TonJamNFTItem.createCellOfClaimStakingRewards({
    queryId: BigInt(Date.now()),
  });

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: nftAddress,
        amount: toNano('0.05').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  return true;
};

export const sendPartnershipContributionTransaction = async (
  tonConnectUI: TonConnectUI,
  amountTon: number,
  paymentReference: string,
  treasuryAddress?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<{ boc: string; txHash: string; paymentReference: string; nanotons: string }> => {
  const targetNetwork = resolveTonNetwork(network);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';
  const resolvedTreasury = (treasuryAddress || getActiveTreasuryAddress(targetNetwork)).trim();

  if (!amountTon || isNaN(amountTon) || amountTon <= 0) {
    throw new Error('Invalid contribution amount. Amount must be greater than 0 Gram.');
  }
  if (!resolvedTreasury || !validateTonAddress(resolvedTreasury, targetNetwork)) {
    throw new Error(`Treasury receiving address is not configured or invalid ${netLabel} format.`);
  }

  const nanotons = parseTonToNanotons(amountTon.toString()).toString();

  const commentCell = beginCell()
    .storeUint(0, 32)
    .storeStringTail(`TonJam Treasury Partnership: ${paymentReference}`)
    .endCell();

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 300,
    messages: [
      {
        address: resolvedTreasury,
        amount: nanotons,
        payload: commentCell.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, targetNetwork);
  const txHash = extractTxHashFromBoc(result.boc);
  return {
    boc: result.boc,
    txHash,
    paymentReference,
    nanotons,
  };
};

export const verifyPartnershipContributionOnChain = async (
  paymentReference: string,
  expectedNanotons: string,
  treasuryAddress: string,
  expectedSenderAddress?: string,
  expectedTxHash?: string,
  network: TonNetwork = getActiveTonNetwork()
): Promise<{
  verified: boolean;
  txHash?: string;
  message: string;
  status: 'verified' | 'pending' | 'unverified';
}> => {
  const targetNetwork = resolveTonNetwork(network);
  const config = getTonConfig(targetNetwork);
  const netLabel = targetNetwork === 'mainnet' ? 'TON Mainnet' : 'TON Testnet';

  try {
    if (!expectedSenderAddress || !expectedSenderAddress.trim()) {
      return {
        verified: false,
        status: 'unverified',
        message: 'Expected sender wallet address is required for partnership transaction verification.',
      };
    }

    if (!treasuryAddress || !validateTonAddress(treasuryAddress, targetNetwork)) {
      return {
        verified: false,
        status: 'unverified',
        message: `Invalid ${netLabel} treasury receiving address configured.`,
      };
    }

    let parsedTreasury: Address;
    try {
      parsedTreasury = Address.parse(treasuryAddress);
    } catch {
      return {
        verified: false,
        status: 'unverified',
        message: 'Failed to parse treasury address format.',
      };
    }

    let parsedSender: Address;
    try {
      parsedSender = Address.parse(expectedSenderAddress);
    } catch {
      return {
        verified: false,
        status: 'unverified',
        message: 'Invalid expected sender address format provided.',
      };
    }

    if (typeof window !== 'undefined' && auth.currentUser && expectedTxHash) {
      const serverCheck = await verifyTonTransactionOnServer({
        txHash: expectedTxHash,
        recipientAddress: treasuryAddress,
        senderAddress: expectedSenderAddress,
        expectedNanotons,
        paymentReference,
        referenceId: paymentReference,
        network: targetNetwork,
      });
      if (serverCheck.verified && serverCheck.status === 'confirmed') {
        return {
          verified: true,
          status: 'verified',
          txHash: serverCheck.txHash || expectedTxHash,
          message: serverCheck.message || `Transaction verified on ${netLabel}.`,
        };
      }
      if (serverCheck.status === 'failed' || serverCheck.status === 'expired') {
        return {
          verified: false,
          status: 'unverified',
          message: serverCheck.message || `Transaction verification failed on ${netLabel}.`,
        };
      }
      return {
        verified: false,
        status: 'pending',
        message:
          serverCheck.message ||
          `Transaction submission received, pending ${netLabel} confirmation.`,
      };
    }

    const client = new TonClient({
      endpoint: getTonEndpoint(targetNetwork),
      apiKey: TONCENTER_API_KEY || undefined,
    });

    for (let attempt = 0; attempt < 3; attempt++) {
      const transactions = await client.getTransactions(parsedTreasury, { limit: 20 });

      for (const tx of transactions) {
        if (!tx.inMessage || !tx.inMessage.info) continue;
        const info = tx.inMessage.info as any;
        if (info.type !== 'internal') continue;

        let destMatches = false;
        try {
          const destAddr = Address.parse(info.dest);
          destMatches =
            destAddr.equals(parsedTreasury) ||
            destAddr.toRawString() === parsedTreasury.toRawString();
        } catch {
          destMatches = String(info.dest).toLowerCase() === treasuryAddress.toLowerCase();
        }
        if (!destMatches) continue;

        let senderMatches = false;
        try {
          const srcAddr = Address.parse(info.src);
          senderMatches =
            srcAddr.equals(parsedSender) || srcAddr.toRawString() === parsedSender.toRawString();
        } catch {
          senderMatches = String(info.src).toLowerCase() === expectedSenderAddress.toLowerCase();
        }
        if (!senderMatches) continue;

        const inValue = info.value?.coins ? info.value.coins.toString() : '0';
        if (inValue !== expectedNanotons) continue;

        if (tx.description && (tx.description as any).aborted) {
          continue;
        }

        const txHash = tx.hash().toString('hex');
        if (expectedTxHash && txHash !== expectedTxHash) {
          continue;
        }

        let memoMatches = false;
        try {
          if (tx.inMessage.body) {
            const slice = tx.inMessage.body.beginParse();
            if (slice.remainingBits >= 32) {
              const op = slice.loadUint(32);
              if (op === 0) {
                const text = slice.loadStringTail();
                if (text && text.includes(paymentReference)) {
                  memoMatches = true;
                }
              }
            }
          }
        } catch {}

        if (!memoMatches) {
          try {
            const rawBoc = tx.inMessage.body.toBoc().toString('base64');
            if (rawBoc.includes(paymentReference)) {
              memoMatches = true;
            }
          } catch {}
        }

        if (!memoMatches) continue;

        return {
          verified: true,
          status: 'verified',
          txHash,
          message: `Transaction conclusively verified on ${netLabel} (${config.chainId}).`,
        };
      }

      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    return {
      verified: false,
      status: 'pending',
      message:
        `Transaction submission received, but pending on-chain ${netLabel} confirmation. Please allow a few seconds for block inclusion.`,
    };
  } catch (err: any) {
    return {
      verified: false,
      status: 'unverified',
      message: err?.message || `Failed to verify transaction on ${netLabel}.`,
    };
  }
};

export type BlockchainTransactionState =
  | 'created'
  | 'awaiting_wallet_approval'
  | 'submitted'
  | 'pending_confirmation'
  | 'confirmed'
  | 'failed'
  | 'expired';

export interface BlockchainTransactionRecord {
  id: string;
  txHash?: string;
  status: BlockchainTransactionState;
  type: string;
  network: TonNetwork;
  amount?: string;
  senderAddress?: string;
  recipientAddress?: string;
  contractAddress?: string;
  explorerUrl?: string;
  scanUrl?: string;
  error?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export const createTransactionLifecycleRecord = (
  type: string,
  details: {
    amount?: string;
    senderAddress?: string;
    recipientAddress?: string;
    contractAddress?: string;
    network?: TonNetwork;
    metadata?: Record<string, any>;
  }
): BlockchainTransactionRecord => {
  const id = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const targetNetwork = resolveTonNetwork(details.network);
  return {
    id,
    status: 'created',
    type,
    network: targetNetwork,
    ...details,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export const updateTransactionLifecycleState = (
  record: BlockchainTransactionRecord,
  nextState: BlockchainTransactionState,
  updates?: { txHash?: string; error?: string; metadata?: Record<string, any> }
): BlockchainTransactionRecord => {
  const targetNetwork = resolveTonNetwork(record.network);
  const updated: BlockchainTransactionRecord = {
    ...record,
    status: nextState,
    updatedAt: new Date().toISOString(),
  };

  if (updates?.txHash) {
    updated.txHash = updates.txHash;
    updated.explorerUrl = getTonViewerUrl(updates.txHash, true, targetNetwork);
    updated.scanUrl = getTonScanUrl(updates.txHash, true, targetNetwork);
  }
  if (updates?.error) {
    updated.error = updates.error;
  }
  if (updates?.metadata) {
    updated.metadata = { ...(record.metadata || {}), ...updates.metadata };
  }

  return updated;
};

export * from './tonGasService';
