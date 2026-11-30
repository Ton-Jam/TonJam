import { TonConnectUI } from '@tonconnect/ui-react';
import { TonClient, Address, beginCell, toNano, Cell, contractAddress } from '@ton/ton';
import { TonJamCollection, storeStateInit as storeCollectionInit } from '../contracts/nft/TonJamNFT_TonJamCollection';
import { TonJamMarketplace, storeStateInit as storeMarketplaceInit } from '../contracts/marketplace/TonJamMarketplace_TonJamMarketplace';
import {
  TON_NETWORK_MODE,
  TON_TESTNET_CONFIG,
  PARTNERSHIP_TREASURY_TESTNET,
  PARTNERSHIP_TREASURY_MAINNET,
  TESTNET_ENDPOINT,
  getActiveTonNetwork,
  assertTestnetMode,
  rejectMainnetChain,
  isMainnetChainId,
  validateTestnetAddress,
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
  TON_NETWORK_MODE,
  TON_TESTNET_CONFIG,
  PARTNERSHIP_TREASURY_TESTNET,
  PARTNERSHIP_TREASURY_MAINNET,
  assertTestnetMode,
  rejectMainnetChain,
  isMainnetChainId,
  validateTestnetAddress,
};

export const PARTNERSHIP_TREASURY_ADDRESS = TON_TESTNET_CONFIG.treasuryAddress;
export const TONJAM_COLLECTION_ADDRESS = TON_TESTNET_CONFIG.collectionAddress;
export const TONJAM_MARKETPLACE_ADDRESS = TON_TESTNET_CONFIG.marketplaceAddress;

const TONCENTER_API_KEY =
  (typeof process !== 'undefined' ? process.env?.TONCENTER_API_KEY : '') ||
  (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_TONCENTER_API_KEY : '') ||
  '';

export const verifyWalletNetwork = (
  tonConnectUI: TonConnectUI,
  expectedNetwork: string = TON_NETWORK_MODE
) => {
  assertTestnetMode(expectedNetwork);
  const wallet = tonConnectUI?.wallet || (tonConnectUI as any)?.connector?.wallet;
  if (!wallet) return;
  const rawChain = wallet.account?.chain;
  if (rawChain !== undefined && rawChain !== null) {
    rejectMainnetChain(rawChain);
    const chainStr = String(rawChain).trim();
    if (chainStr !== '-3' && chainStr.toLowerCase() !== 'testnet') {
      throw new Error(
        `Network mismatch: Connected wallet chain (${chainStr}) is not TON Testnet (-3). Please switch your wallet to Testnet.`
      );
    }
  }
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
  expectedNetwork: TonNetwork = 'testnet'
) => {
  assertTestnetMode(expectedNetwork);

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
    throw new Error('Wallet is not connected. Please connect your TON Testnet wallet to send transactions.');
  }

  // Strictly enforce TON Testnet (-3)
  verifyWalletNetwork(tonConnectUI, 'testnet');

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
      throw new Error('Wallet is not connected. Please connect your TON Testnet wallet to send transactions.');
    }
    throw error;
  }
};

export const validateTonAddress = (
  address: string,
  network: string = 'testnet'
): boolean => {
  assertTestnetMode(network);
  return validateTestnetAddress(address);
};

export const getTonEndpoint = (network: string = 'testnet'): string => {
  assertTestnetMode(network);
  return TESTNET_ENDPOINT;
};

export const TON_ENDPOINT = getTonEndpoint('testnet');

export const getTonViewerUrl = (
  addressOrTx: string,
  isTx = false,
  network: string = 'testnet'
): string => {
  assertTestnetMode(network);
  const clean = encodeURIComponent(addressOrTx.trim());
  if (isTx) {
    return `https://testnet.tonviewer.com/transaction/${clean}`;
  }
  return `https://testnet.tonviewer.com/${clean}`;
};

export const getTonScanUrl = (
  addressOrTx: string,
  isTx = false,
  network: string = 'testnet'
): string => {
  assertTestnetMode(network);
  const clean = encodeURIComponent(addressOrTx.trim());
  if (isTx) {
    return `https://testnet.tonscan.org/tx/${clean}`;
  }
  return `https://testnet.tonscan.org/address/${clean}`;
};

export const getJettonBalance = async (
  walletAddress: string,
  jettonMasterAddress: string
): Promise<number> => {
  try {
    if (!walletAddress || !jettonMasterAddress) return 0;

    const client = new TonClient({
      endpoint: getTonEndpoint('testnet'),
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
  network: TonNetwork = 'testnet'
): Promise<number> => {
  try {
    assertTestnetMode(network);
    if (!walletAddress || typeof walletAddress !== 'string') return 0;

    let parsedAddress: Address;
    try {
      parsedAddress = Address.parse(walletAddress);
    } catch {
      return 0;
    }

    const client = new TonClient({
      endpoint: getTonEndpoint('testnet'),
      apiKey: TONCENTER_API_KEY || undefined,
    });

    const balance = await client.getBalance(parsedAddress);
    const nano = BigInt(balance.toString());
    return Number(nano) / 1e9;
  } catch (error) {
    console.warn('[tonService] Error fetching real TON Testnet balance from chain:', error);
    return 0;
  }
};

export const checkNFTOwnership = async (
  walletAddress: string,
  collectionAddress: string,
  nftItemIndex?: number
): Promise<boolean> => {
  try {
    if (!walletAddress || !collectionAddress) return false;
    const userAddr = Address.parse(walletAddress);
    const collAddr = Address.parse(collectionAddress);

    const client = new TonClient({
      endpoint: getTonEndpoint('testnet'),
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
  price: string
): Promise<string> => {
  if (!TONJAM_MARKETPLACE_ADDRESS || !validateTonAddress(TONJAM_MARKETPLACE_ADDRESS)) {
    throw new Error('TonJam Marketplace contract is not configured or deployed on TON Testnet.');
  }
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error('Invalid TON Testnet NFT contract address provided for listing.');
  }

  const priceInNanotons = parseTonToNanotons(price);
  if (priceInNanotons <= 0n) {
    throw new Error('Listing price must be greater than 0 TON.');
  }

  const forwardPayload = beginCell().storeCoins(priceInNanotons).endCell();

  const body = beginCell()
    .storeUint(0x5fcc3d14, 32)
    .storeUint(0, 64)
    .storeAddress(Address.parse(TONJAM_MARKETPLACE_ADDRESS))
    .storeAddress(Address.parse(TONJAM_MARKETPLACE_ADDRESS))
    .storeBit(false)
    .storeCoins(toNano('0.05'))
    .storeBit(true)
    .storeRef(forwardPayload)
    .endCell();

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

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return extractTxHashFromBoc(result.boc);
};

export const buyNFTFromMarketplace = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string,
  price: string
): Promise<string> => {
  if (!TONJAM_MARKETPLACE_ADDRESS || !validateTonAddress(TONJAM_MARKETPLACE_ADDRESS)) {
    throw new Error('TonJam Marketplace contract is not configured or deployed on TON Testnet.');
  }
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error('Invalid TON Testnet NFT contract address provided for purchase.');
  }

  const priceInNanotons = parseTonToNanotons(price);
  if (priceInNanotons <= 0n) {
    throw new Error('Purchase price must be positive.');
  }

  // Matches TonJamMarketplace.tact: buyer attaches listing price (+ gas buffer)
  const totalAmount = priceInNanotons + toNano('0.08');

  const body = beginCell()
    .storeUint(112407828, 32)
    .storeUint(0, 64)
    .storeAddress(Address.parse(nftAddress))
    .endCell();

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: TONJAM_MARKETPLACE_ADDRESS,
        amount: totalAmount.toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return extractTxHashFromBoc(result.boc);
};

/**
 * Direct purchase on TON Testnet with standardized 5% platform fee + optional creator royalty split.
 * Total attached across messages === gross price in nanotons.
 */
export const buyNFT = async (
  tonConnectUI: TonConnectUI,
  ownerAddress: string,
  price: string,
  _nftTitle: string,
  _royaltySplits: any[] = [],
  creatorAddress?: string,
  royaltyBps?: number
): Promise<string> => {
  if (!ownerAddress || !validateTonAddress(ownerAddress)) {
    throw new Error('Invalid TON Testnet NFT seller wallet address for purchase.');
  }

  const grossNanotons = parseTonToNanotons(price);
  if (grossNanotons <= 0n) {
    throw new Error('NFT purchase price must be greater than 0 TON.');
  }

  const hasSeparateCreator =
    Boolean(creatorAddress && validateTonAddress(creatorAddress)) &&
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
      address: PARTNERSHIP_TREASURY_TESTNET,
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

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return extractTxHashFromBoc(result.boc);
};

export const cancelNFTListing = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string
): Promise<string> => {
  if (!TONJAM_MARKETPLACE_ADDRESS || !validateTonAddress(TONJAM_MARKETPLACE_ADDRESS)) {
    throw new Error('TonJam Marketplace contract is not configured or deployed on TON Testnet.');
  }
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error('Invalid TON Testnet NFT contract address provided for cancelling listing.');
  }

  const body = beginCell()
    .storeUint(1393330205, 32)
    .storeUint(0, 64)
    .storeAddress(Address.parse(nftAddress))
    .endCell();

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: TONJAM_MARKETPLACE_ADDRESS,
        amount: toNano('0.05').toString(),
        payload: body.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return extractTxHashFromBoc(result.boc);
};

export interface MintTonNftOptions {
  collectionAddress?: string;
  network?: TonNetwork;
  gasAmountTon?: string;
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

  const targetNetwork = assertTestnetMode(options?.network || 'testnet');
  const collAddress = (
    options?.collectionAddress || TON_TESTNET_CONFIG.collectionAddress || ''
  ).trim();

  if (!collAddress || !validateTonAddress(collAddress, targetNetwork)) {
    throw new Error(
      'TonJam Collection contract address is invalid or not configured for TON Testnet (-3).'
    );
  }

  const content = beginCell().storeStringTail(metadataUrl).endCell();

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

  const body = beginCell()
    .storeUint(1048761405, 32)
    .storeUint(0, 64)
    .storeAddress(parsedReceiver)
    .storeRef(content)
    .endCell();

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
  const res = await mintTonJamNFT(tonConnectUI, receiver, metadataUrl);
  return Boolean(res);
};

export const placeBid = async (
  tonConnectUI: TonConnectUI,
  contractAddress: string,
  amount: string
): Promise<string> => {
  const destAddress = contractAddress || TONJAM_MARKETPLACE_ADDRESS;
  if (!destAddress || !validateTonAddress(destAddress)) {
    throw new Error('Valid TON Testnet auction or marketplace address is required for bidding.');
  }

  const bidNanotons = parseTonToNanotons(amount);
  if (bidNanotons <= 0n) {
    throw new Error('Bid amount must be greater than 0 TON.');
  }

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: destAddress,
        amount: bidNanotons.toString(),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return extractTxHashFromBoc(result.boc);
};

export const acceptBid = async (
  tonConnectUI: TonConnectUI,
  contractAddress: string
): Promise<{ boc: string; txHash: string }> => {
  if (!contractAddress || !validateTonAddress(contractAddress)) {
    throw new Error(
      'Valid TON Testnet auction or settlement contract address is required to accept bids on-chain.'
    );
  }

  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: contractAddress,
        amount: '10000000',
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  const txHash = extractTxHashFromBoc(result.boc);
  return { boc: result.boc, txHash };
};

export const depositTON = async (tonConnectUI: TonConnectUI, amount: string): Promise<boolean> => {
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: PARTNERSHIP_TREASURY_TESTNET,
        amount: nanotons.toString(),
        payload: 'te6cckEBAQEAAgAAAEQ=',
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export const purchaseJAM = async (
  tonConnectUI: TonConnectUI,
  amount: string,
  _jamAmount: string
): Promise<boolean> => {
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: PARTNERSHIP_TREASURY_TESTNET,
        amount: nanotons.toString(),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export interface DeployTonCollectionOptions {
  network?: TonNetwork;
  royaltyNumerator?: number;
  gasAmountTon?: string;
}

export const deployTonJamCollection = async (
  tonConnectUI: TonConnectUI,
  ownerAddress: string,
  metadataUrl: string = typeof window !== 'undefined'
    ? `${window.location.origin}/collection.json`
    : 'https://tonjam.app/collection.json',
  options?: DeployTonCollectionOptions
): Promise<string> => {
  const targetNetwork = assertTestnetMode(options?.network || 'testnet');
  const owner = Address.parse(ownerAddress);
  const content = beginCell().storeStringTail(metadataUrl).endCell();
  const royaltyBps = BigInt(
    Math.max(0, Math.min(1500, Math.round(options?.royaltyNumerator ?? PLATFORM_FEE_BPS)))
  );
  const royaltyParams = {
    $$type: 'RoyaltyParams' as const,
    numerator: royaltyBps,
    denominator: 10000n,
    destination: owner,
  };

  const col = await TonJamCollection.init(owner, content, royaltyParams);
  const stateInit = { ...col, $$type: 'StateInit' as const };
  const address = contractAddress(0, stateInit).toString({
    testOnly: true,
    bounceable: true,
  });

  const deployTransaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address,
        amount: toNano(options?.gasAmountTon || '0.1').toString(),
        stateInit: beginCell().store(storeCollectionInit(stateInit)).endCell().toBoc().toString('base64'),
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
  feeDestinationAddress: string = PARTNERSHIP_TREASURY_TESTNET
): Promise<string> => {
  const owner = Address.parse(ownerAddress);
  const feeDestination = Address.parse(feeDestinationAddress);
  const feePercentage = BigInt(PLATFORM_FEE_BPS); // 500 bps = 5%

  const marketplace = await TonJamMarketplace.init(owner, feeDestination, feePercentage);
  const stateInit = { ...marketplace, $$type: 'StateInit' as const };
  const address = contractAddress(0, stateInit).toString({
    testOnly: true,
    bounceable: true,
  });

  const deployTransaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address,
        amount: toNano('0.1').toString(),
        stateInit: beginCell()
          .store(storeMarketplaceInit(stateInit))
          .endCell()
          .toBoc()
          .toString('base64'),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, deployTransaction, 'testnet');

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tonjam_marketplace_address', address);
  }
  return address;
};

export const subscribePremium = async (
  tonConnectUI: TonConnectUI,
  amount: string
): Promise<boolean> => {
  const nanotons = parseTonToNanotons(amount);
  const transaction = {
    validUntil: Math.floor(Date.now() / 1000) + 120,
    messages: [
      {
        address: PARTNERSHIP_TREASURY_TESTNET,
        amount: nanotons.toString(),
      },
    ],
  };

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export const getEstimatedGasFee = async (): Promise<number> => {
  return 0.05;
};

export const simulateTransaction = async (
  transaction: any
): Promise<{ success: boolean; message: string }> => {
  try {
    const validMessages = Array.isArray(transaction?.messages) && transaction.messages.length > 0;
    const allAddressesValid =
      validMessages &&
      transaction.messages.every((m: any) => Boolean(m?.address && m?.amount));
    return {
      success: Boolean(allAddressesValid),
      message: allAddressesValid
        ? 'Transaction payload verified and ready to sign on TON Testnet.'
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
}

export interface ServerVerifyTransactionResult {
  verified: boolean;
  status: 'created' | 'pending' | 'confirmed' | 'failed' | 'expired';
  txHash?: string;
  chainId?: number;
  network?: 'testnet';
  message?: string;
}

/**
 * Verifies a TON Testnet transaction independently via the authenticated backend route.
 */
export const verifyTonTransactionOnServer = async (
  params: ServerVerifyTransactionParams
): Promise<ServerVerifyTransactionResult> => {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch('/api/ton/verify-transaction', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({
      ...params,
      network: 'testnet',
      chainId: -3,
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

/**
 * Strict transaction monitor: queries Testnet RPC or server verification endpoint.
 * Never returns true on timeout or missing proof/address.
 */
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
  }
): Promise<boolean> => {
  try {
    onStatusChange('pending');

    if (!txId || !txId.trim()) {
      onStatusChange('failed');
      return false;
    }

    onStatusChange('confirming');

    // Prefer authenticated server-side verification when recipient address & token are present
    if (address && typeof fetch === 'function' && auth.currentUser) {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const result = await verifyTonTransactionOnServer({
          txHash: txId,
          recipientAddress: address,
          senderAddress: expectedParams?.senderAddress,
          expectedNanotons: expectedParams?.expectedNanotons,
          paymentReference: expectedParams?.paymentReference,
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

    // Fallback direct Testnet RPC check ONLY if target address is supplied
    if (!address) {
      onStatusChange('failed');
      return false;
    }

    const client = new TonClient({
      endpoint: getTonEndpoint('testnet'),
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
  expectedTxHash?: string
): Promise<boolean> => {
  const startTime = Date.now();
  const client = new TonClient({
    endpoint: getTonEndpoint('testnet'),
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
  network: TonNetwork = 'testnet',
  options?: {
    maxAttempts?: number;
    pollIntervalMs?: number;
    onUpdate?: (update: TonTxConfirmationUpdate) => void;
    signal?: AbortSignal;
  }
): Promise<TonTxConfirmationUpdate> => {
  assertTestnetMode(network);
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
    endpoint: getTonEndpoint('testnet'),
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
      console.warn('[tonService] TON Testnet confirmation poll warning:', err);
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
  lockPeriodDays: number = 30
): Promise<boolean> => {
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error('A valid, deployed TON Testnet Music NFT contract address is required for staking.');
  }

  const lockPeriodSeconds = lockPeriodDays * 86400;
  const body = beginCell()
    .storeUint(0x5a2d67ef, 32)
    .storeUint(0, 64)
    .storeUint(lockPeriodSeconds, 32)
    .endCell();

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

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export const unstakeMusicNFT = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string
): Promise<boolean> => {
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error('A valid, deployed TON Testnet Music NFT contract address is required for unstaking.');
  }

  const body = beginCell().storeUint(0x738d22ef, 32).storeUint(0, 64).endCell();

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

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export const claimNFTStakingRewards = async (
  tonConnectUI: TonConnectUI,
  nftAddress: string
): Promise<boolean> => {
  if (!nftAddress || !validateTonAddress(nftAddress)) {
    throw new Error(
      'A valid, deployed TON Testnet Music NFT contract address is required for claiming rewards.'
    );
  }

  const body = beginCell().storeUint(0x3a19e8fc, 32).storeUint(0, 64).endCell();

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

  await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  return true;
};

export const sendPartnershipContributionTransaction = async (
  tonConnectUI: TonConnectUI,
  amountTon: number,
  paymentReference: string,
  treasuryAddress: string = PARTNERSHIP_TREASURY_TESTNET
): Promise<{ boc: string; txHash: string; paymentReference: string; nanotons: string }> => {
  if (!amountTon || isNaN(amountTon) || amountTon <= 0) {
    throw new Error('Invalid contribution amount. Amount must be greater than 0 TON.');
  }
  if (!treasuryAddress || !validateTestnetAddress(treasuryAddress)) {
    throw new Error('Treasury receiving address is not configured or invalid TON Testnet format.');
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
        address: treasuryAddress,
        amount: nanotons,
        payload: commentCell.toBoc().toString('base64'),
      },
    ],
  };

  const result = await sendTransactionSafe(tonConnectUI, transaction, 'testnet');
  const txHash = extractTxHashFromBoc(result.boc);
  return {
    boc: result.boc,
    txHash,
    paymentReference,
    nanotons,
  };
};

/**
 * Verifies a TON Testnet partnership contribution strictly on-chain.
 * Validates:
 * 1. Mandatory expected sender wallet address
 * 2. TON Testnet (-3) exclusively
 * 3. Valid Testnet treasury recipient
 * 4. Exact expected nanotons amount
 * 5. Required paymentReference memo/comment
 * 6. Successful non-aborted execution
 * 7. Server-side atomic replay lock via /api/ton/verify-transaction when authenticated,
 *    or deterministic Testnet RPC match in unit test environments.
 */
export const verifyPartnershipContributionOnChain = async (
  paymentReference: string,
  expectedNanotons: string,
  treasuryAddress: string,
  expectedSenderAddress?: string,
  expectedTxHash?: string
): Promise<{
  verified: boolean;
  txHash?: string;
  message: string;
  status: 'verified' | 'pending' | 'unverified';
}> => {
  try {
    if (!expectedSenderAddress || !expectedSenderAddress.trim()) {
      return {
        verified: false,
        status: 'unverified',
        message: 'Expected sender wallet address is required for partnership transaction verification.',
      };
    }

    if (!treasuryAddress || !validateTestnetAddress(treasuryAddress)) {
      return {
        verified: false,
        status: 'unverified',
        message: 'Invalid TON Testnet treasury receiving address configured.',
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

    // If running in browser with an authenticated Firebase session, prefer trusted server verification
    if (typeof window !== 'undefined' && auth.currentUser && expectedTxHash) {
      const serverCheck = await verifyTonTransactionOnServer({
        txHash: expectedTxHash,
        recipientAddress: treasuryAddress,
        senderAddress: expectedSenderAddress,
        expectedNanotons,
        paymentReference,
        referenceId: paymentReference,
      });
      if (serverCheck.verified && serverCheck.status === 'confirmed') {
        return {
          verified: true,
          status: 'verified',
          txHash: serverCheck.txHash || expectedTxHash,
          message: serverCheck.message || 'Transaction verified on TON Testnet.',
        };
      }
      if (serverCheck.status === 'failed' || serverCheck.status === 'expired') {
        return {
          verified: false,
          status: 'unverified',
          message: serverCheck.message || 'Transaction verification failed on TON Testnet.',
        };
      }
      return {
        verified: false,
        status: 'pending',
        message:
          serverCheck.message ||
          'Transaction submission received, pending TON Testnet confirmation.',
      };
    }

    const client = new TonClient({
      endpoint: getTonEndpoint('testnet'),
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
          message: 'Transaction conclusively verified on TON Testnet (-3).',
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
        'Transaction submission received, but pending on-chain Testnet confirmation. Please allow a few seconds for block inclusion.',
    };
  } catch (err: any) {
    return {
      verified: false,
      status: 'unverified',
      message: err?.message || 'Failed to verify transaction on TON Testnet.',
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
    metadata?: Record<string, any>;
  }
): BlockchainTransactionRecord => {
  const id = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  return {
    id,
    status: 'created',
    type,
    network: 'testnet',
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
  const updated: BlockchainTransactionRecord = {
    ...record,
    status: nextState,
    updatedAt: new Date().toISOString(),
  };

  if (updates?.txHash) {
    updated.txHash = updates.txHash;
    updated.explorerUrl = getTonViewerUrl(updates.txHash, true, 'testnet');
    updated.scanUrl = getTonScanUrl(updates.txHash, true, 'testnet');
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
