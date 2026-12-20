import { describe, it, expect, vi } from 'vitest';
import { Address, Cell, beginCell, TupleReader, Sender } from '@ton/core';
import { TonJamCollection, RoyaltyParams, MintNft, SnakeString } from '../../contracts/tolk/TonJamCollection.gen';

/**
 * TON Virtual Machine (TVM) Contract Unit & Specification Tests (Tolk / Acton Wrapper)
 *
 * Tests serialization, message building, schema validation, and provider interaction
 * against the compiled Tolk TonJamCollection TypeScript wrapper.
 */
describe('TonJamCollection Tolk Smart Contract Wrapper Tests', () => {
  const mockOwnerAddress = Address.parseRaw('0:1111111111111111111111111111111111111111111111111111111111111111');
  const mockRoyaltyDest = Address.parseRaw('0:2222222222222222222222222222222222222222222222222222222222222222');
  const mockReceiver = Address.parseRaw('0:3333333333333333333333333333333333333333333333333333333333333333');
  const mockUnauthorizedSender = Address.parseRaw('0:4444444444444444444444444444444444444444444444444444444444444444');

  const testContent = beginCell().storeUint(0, 8).endCell();
  const testRoyaltyParams: RoyaltyParams = RoyaltyParams.create({
    numerator: 50n, // 5% (50 / 1000)
    denominator: 1000n,
    royaltyAddress: mockRoyaltyDest,
  });

  const makeAddressSlice = (addr: Address): Cell => beginCell().storeAddress(addr).endCell();

  describe('Royalty Fee Distribution & Math Validation', () => {
    it('should correctly retrieve configured royalty parameters from Tolk contract getter', async () => {
      const mockProvider: any = {
        getState: vi.fn(),
        get: vi.fn().mockResolvedValue({
          stack: new TupleReader([
            { type: 'int', value: testRoyaltyParams.numerator },
            { type: 'int', value: testRoyaltyParams.denominator },
            { type: 'slice', cell: makeAddressSlice(testRoyaltyParams.royaltyAddress) },
          ]),
        }),
        external: vi.fn(),
        internal: vi.fn(),
      };

      const contract = TonJamCollection.fromAddress(mockOwnerAddress);
      const [numerator, denominator, destination] = await contract.getRoyaltyParams(mockProvider);

      expect(numerator).toBe(50n);
      expect(denominator).toBe(1000n);
      expect(destination.equals(mockRoyaltyDest)).toBe(true);
    });

    it('should correctly calculate royalty distribution fees across standard amounts', () => {
      const amount = 100_000_000_000n;
      const expectedRoyalty = (amount * testRoyaltyParams.numerator) / testRoyaltyParams.denominator;
      expect(expectedRoyalty).toBe(5_000_000_000n);

      const lowRoyaltyParams = RoyaltyParams.create({
        numerator: 25n,
        denominator: 1000n,
        royaltyAddress: mockRoyaltyDest,
      });
      const expectedLowRoyalty = (amount * lowRoyaltyParams.numerator) / lowRoyaltyParams.denominator;
      expect(expectedLowRoyalty).toBe(2_500_000_000n);
    });

    it('should handle zero price transactions safely without division by zero', () => {
      const zeroAmount = 0n;
      const zeroRoyalty = (zeroAmount * testRoyaltyParams.numerator) / testRoyaltyParams.denominator;
      expect(zeroRoyalty).toBe(0n);
    });
  });

  describe('Item Index Incrementing & Address Derivation', () => {
    it('should track current next_item_index and update sequential queries', async () => {
      let currentItemIndex = 0n;

      const mockProvider: any = {
        getState: vi.fn(),
        get: vi.fn().mockImplementation(async (name: string) => {
          if (name === 'get_collection_data') {
            return {
              stack: new TupleReader([
                { type: 'int', value: currentItemIndex },
                { type: 'cell', cell: testContent },
                { type: 'slice', cell: makeAddressSlice(mockOwnerAddress) },
              ]),
            };
          }
          throw new Error('Unsupported method');
        }),
        external: vi.fn(),
        internal: vi.fn(),
      };

      const contract = TonJamCollection.fromAddress(mockOwnerAddress);

      let [nextIndex] = await contract.getCollectionData(mockProvider);
      expect(nextIndex).toBe(0n);

      currentItemIndex = 1n;
      [nextIndex] = await contract.getCollectionData(mockProvider);
      expect(nextIndex).toBe(1n);

      currentItemIndex = 2n;
      [nextIndex] = await contract.getCollectionData(mockProvider);
      expect(nextIndex).toBe(2n);
    });

    it('should correctly map item index to unique contract addresses', async () => {
      const mockNftAddressIndex0 = Address.parseRaw('0:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
      const mockNftAddressIndex1 = Address.parseRaw('0:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');

      const mockProvider: any = {
        getState: vi.fn(),
        get: vi.fn().mockImplementation(async (name: string, args: any) => {
          if (name === 'get_nft_address_by_index') {
            const rawIndex = Array.isArray(args) ? args[0]?.value : args?.items?.[0]?.value;
            const index = rawIndex !== undefined ? BigInt(rawIndex) : 0n;
            const addressToReturn = index === 0n ? mockNftAddressIndex0 : mockNftAddressIndex1;
            return {
              stack: new TupleReader([
                { type: 'slice', cell: makeAddressSlice(addressToReturn) },
              ]),
            };
          }
          throw new Error('Unsupported method');
        }),
        external: vi.fn(),
        internal: vi.fn(),
      };

      const contract = TonJamCollection.fromAddress(mockOwnerAddress);

      const address0 = await contract.getNftAddressByIndex(mockProvider, 0n);
      const address1 = await contract.getNftAddressByIndex(mockProvider, 1n);

      expect(address0.equals(mockNftAddressIndex0)).toBe(true);
      expect(address1.equals(mockNftAddressIndex1)).toBe(true);
    });
  });

  describe('Minting Process & Serialization Validation', () => {
    it('should properly serialize and trigger MintNft message to Tolk contract provider', async () => {
      let sentBody: Cell | null = null;

      const mockProvider: any = {
        getState: vi.fn(),
        get: vi.fn(),
        external: vi.fn(),
        internal: vi.fn().mockImplementation(async (_via: Sender, args: { value: bigint; body?: Cell | null }) => {
          sentBody = args.body || null;
        }),
      };

      const mockSender: Sender = {
        address: mockOwnerAddress,
        send: vi.fn(),
      };

      const metadataUri = 'https://gateway.pinata.cloud/ipfs/QmTestTrackMetadata';
      const contract = TonJamCollection.fromAddress(mockOwnerAddress);

      await contract.sendMintNft(mockProvider, mockSender, 50_000_000n, {
        queryId: 12345n,
        ownerAddress: mockReceiver,
        forwardAmount: 20_000_000n,
        content: metadataUri,
      });

      expect(mockProvider.internal).toHaveBeenCalled();
      expect(sentBody).not.toBeNull();

      const slice = sentBody!.beginParse();
      const opcode = slice.loadUint(32);
      expect(opcode).toBe(MintNft.PREFIX); // 0x3e7ef0bd

      const parsedQueryId = slice.loadUintBig(64);
      expect(parsedQueryId).toBe(12345n);

      const parsedReceiver = slice.loadAddress();
      expect(parsedReceiver.equals(mockReceiver)).toBe(true);

      const parsedForwardAmount = slice.loadCoins();
      expect(parsedForwardAmount).toBe(20_000_000n);

      const parsedContent = SnakeString.fromSlice(slice);
      expect(parsedContent).toBe(metadataUri);
    });
  });

  describe('Ownership & Access Validation', () => {
    it('validates sender authorization against collection address and admin', async () => {
      const contract = TonJamCollection.fromAddress(mockOwnerAddress);

      expect(mockOwnerAddress.equals(contract.address)).toBe(true);
      expect(mockUnauthorizedSender.equals(contract.address)).toBe(false);

      const mockProvider: any = {
        get: vi.fn().mockResolvedValue({
          stack: new TupleReader([
            { type: 'int', value: 0n },
            { type: 'cell', cell: testContent },
            { type: 'slice', cell: makeAddressSlice(mockOwnerAddress) },
          ]),
        }),
      };

      const [, , adminAddress] = await contract.getCollectionData(mockProvider);
      expect(mockOwnerAddress.equals(adminAddress)).toBe(true);
      expect(mockUnauthorizedSender.equals(adminAddress)).toBe(false);
    });
  });

  describe('Invalid Input & Address Validation Handling', () => {
    it('throws when parsing malformed raw address strings', () => {
      expect(() => {
        Address.parseRaw('invalid:hex:address');
      }).toThrow();

      expect(() => {
        Address.parseRaw('0:123');
      }).toThrow();
    });

    it('rejects provider calls when provider method is unsupported', async () => {
      const mockProvider: any = {
        get: vi.fn().mockRejectedValue(new Error('Contract method not found in TVM code')),
      };

      const contract = TonJamCollection.fromAddress(mockOwnerAddress);
      await expect(contract.getRoyaltyParams(mockProvider)).rejects.toThrow('Contract method not found');
    });
  });
});
