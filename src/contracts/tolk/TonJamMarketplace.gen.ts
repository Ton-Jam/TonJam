// AUTO-GENERATED, do not edit
// It's a TypeScript wrapper for a TonJamMarketplace contract in Tolk.
/* eslint-disable */

import * as c from '@ton/core';
import { beginCell, ContractProvider, Sender, SendMode } from '@ton/core';

// ————————————————————————————————————————————
//   predefined types and functions
//

type RemainingBitsAndRefs = c.Slice

type StoreCallback<T> = (obj: T, b: c.Builder) => void
type LoadCallback<T> = (s: c.Slice) => T

export type CellRef<T> = {
    ref: T
}

function makeCellFrom<T>(self: T, storeFn_T: StoreCallback<T>): c.Cell {
    let b = beginCell();
    storeFn_T(self, b);
    return b.endCell();
}

function loadAndCheckPrefix32(s: c.Slice, expected: number, structName: string): void {
    let prefix = s.loadUint(32);
    if (prefix !== expected) {
        throw new Error(`Incorrect prefix for '${structName}': expected 0x${expected.toString(16).padStart(8, '0')}, got 0x${prefix.toString(16).padStart(8, '0')}`);
    }
}

function lookupPrefix(s: c.Slice, expected: number, prefixLen: number): boolean {
    return s.remainingBits >= prefixLen && s.preloadUint(prefixLen) === expected;
}

function throwNonePrefixMatch(fieldPath: string): never {
    throw new Error(`Incorrect prefix for '${fieldPath}': none of variants matched`);
}

function storeCellRef<T>(cell: CellRef<T>, b: c.Builder, storeFn_T: StoreCallback<T>): void {
    let b_ref = c.beginCell();
    storeFn_T(cell.ref, b_ref);
    b.storeRef(b_ref.endCell());
}

function loadCellRef<T>(s: c.Slice, loadFn_T: LoadCallback<T>): CellRef<T> {
    let s_ref = s.loadRef().beginParse();
    return { ref: loadFn_T(s_ref) };
}

function storeTolkRemaining(v: RemainingBitsAndRefs, b: c.Builder): void {
    b.storeSlice(v);
}

function loadTolkRemaining(s: c.Slice): RemainingBitsAndRefs {
    let rest = s.clone();
    s.loadBits(s.remainingBits);
    while (s.remainingRefs) {
        s.loadRef();
    }
    return rest;
}

function storeTolkNullable<T>(v: T | null, b: c.Builder, storeFn_T: StoreCallback<T>): void {
    if (v === null) {
        b.storeUint(0, 1);
    } else {
        b.storeUint(1, 1);
        storeFn_T(v, b);
    }
}

function createDictionaryValue<V>(loadFn_V: LoadCallback<V>, storeFn_V: StoreCallback<V>): c.DictionaryValue<V> {
    return {
        serialize(self: V, b: c.Builder) {
            storeFn_V(self, b);
        },
        parse(s: c.Slice): V {
            const value = loadFn_V(s);
            s.endParse();
            return value;
        }
    }
}

// ————————————————————————————————————————————
//   parse get methods result from a TVM stack
//

class StackReader {
    constructor(private tuple: c.TupleItem[]) {
    }

    static fromGetMethod(expectedN: number, getMethodResult: { stack: c.TupleReader }): StackReader {
        let tuple = [] as c.TupleItem[];
        while (getMethodResult.stack.remaining) {
            tuple.push(getMethodResult.stack.pop());
        }
        if (tuple.length !== expectedN) {
            throw new Error(`expected ${expectedN} stack width, got ${tuple.length}`);
        }
        return new StackReader(tuple);
    }

    private popExpecting<ItemT>(itemType: string): ItemT {
        const item = this.tuple.shift();
        if (item?.type === itemType) {
            return item as ItemT;
        }
        throw new Error(`not '${itemType}' on a stack`);
    }

    private popCellLike(): c.Cell {
        const item = this.tuple.shift();
        if (item && (item.type === 'cell' || item.type === 'slice' || item.type === 'builder')) {
            return item.cell;
        }
        throw new Error(`not cell/slice on a stack`);
    }

    readBigInt(): bigint {
        return this.popExpecting<c.TupleItemInt>('int').value;
    }

    readBoolean(): boolean {
        return this.popExpecting<c.TupleItemInt>('int').value !== 0n;
    }

    readCell(): c.Cell {
        return this.popCellLike();
    }

    readSlice(): c.Slice {
        return this.popCellLike().beginParse();
    }

    readNullable<T>(readFn_T: (r: StackReader) => T): T | null {
        if (this.tuple[0].type === 'null') {
            this.tuple.shift();
            return null;
        }
        return readFn_T(this);
    }
}

// ————————————————————————————————————————————
//   auto-generated serializers to/from cells
//

type coins = bigint

type uint16 = bigint
type uint32 = bigint
type uint64 = bigint

/**
 > struct SaleListingParties {
 >     sellerAddress: address
 >     nftOwnerAddress: address
 >     creatorAddress: address
 > }
 */
export interface SaleListingParties {
    readonly $: 'SaleListingParties'
    sellerAddress: c.Address
    nftOwnerAddress: c.Address
    creatorAddress: c.Address
}

export const SaleListingParties = {
    create(args: {
        sellerAddress: c.Address
        nftOwnerAddress: c.Address
        creatorAddress: c.Address
    }): SaleListingParties {
        return {
            $: 'SaleListingParties',
            ...args
        }
    },
    fromSlice(s: c.Slice): SaleListingParties {
        return {
            $: 'SaleListingParties',
            sellerAddress: s.loadAddress(),
            nftOwnerAddress: s.loadAddress(),
            creatorAddress: s.loadAddress(),
        }
    },
    store(self: SaleListingParties, b: c.Builder): void {
        b.storeAddress(self.sellerAddress);
        b.storeAddress(self.nftOwnerAddress);
        b.storeAddress(self.creatorAddress);
    },
    toCell(self: SaleListingParties): c.Cell {
        return makeCellFrom<SaleListingParties>(self, SaleListingParties.store);
    }
}

/**
 > struct SaleListing {
 >     parties: Cell<SaleListingParties>
 >     price: coins
 >     royaltyBps: uint16
 >     createdAt: uint32
 > }
 */
export interface SaleListing {
    readonly $: 'SaleListing'
    parties: CellRef<SaleListingParties>
    price: coins
    royaltyBps: uint16
    createdAt: uint32
}

export const SaleListing = {
    create(args: {
        parties: CellRef<SaleListingParties>
        price: coins
        royaltyBps: uint16
        createdAt: uint32
    }): SaleListing {
        return {
            $: 'SaleListing',
            ...args
        }
    },
    fromSlice(s: c.Slice): SaleListing {
        return {
            $: 'SaleListing',
            parties: loadCellRef<SaleListingParties>(s, SaleListingParties.fromSlice),
            price: s.loadCoins(),
            royaltyBps: s.loadUintBig(16),
            createdAt: s.loadUintBig(32),
        }
    },
    store(self: SaleListing, b: c.Builder): void {
        storeCellRef<SaleListingParties>(self.parties, b, SaleListingParties.store);
        b.storeCoins(self.price);
        b.storeUint(self.royaltyBps, 16);
        b.storeUint(self.createdAt, 32);
    },
    toCell(self: SaleListing): c.Cell {
        return makeCellFrom<SaleListing>(self, SaleListing.store);
    }
}

/**
 > struct AuctionParticipants {
 >     sellerAddress: address
 >     creatorAddress: address
 >     highestBidder: address?
 > }
 */
export interface AuctionParticipants {
    readonly $: 'AuctionParticipants'
    sellerAddress: c.Address
    creatorAddress: c.Address
    highestBidder: c.Address | null
}

export const AuctionParticipants = {
    create(args: {
        sellerAddress: c.Address
        creatorAddress: c.Address
        highestBidder: c.Address | null
    }): AuctionParticipants {
        return {
            $: 'AuctionParticipants',
            ...args
        }
    },
    fromSlice(s: c.Slice): AuctionParticipants {
        return {
            $: 'AuctionParticipants',
            sellerAddress: s.loadAddress(),
            creatorAddress: s.loadAddress(),
            highestBidder: s.loadMaybeAddress(),
        }
    },
    store(self: AuctionParticipants, b: c.Builder): void {
        b.storeAddress(self.sellerAddress);
        b.storeAddress(self.creatorAddress);
        b.storeAddress(self.highestBidder);
    },
    toCell(self: AuctionParticipants): c.Cell {
        return makeCellFrom<AuctionParticipants>(self, AuctionParticipants.store);
    }
}

/**
 > struct AuctionState {
 >     participants: Cell<AuctionParticipants>
 >     minBid: coins
 >     highestBid: coins
 >     royaltyBps: uint16
 >     endTime: uint32
 >     resolved: bool
 > }
 */
export interface AuctionState {
    readonly $: 'AuctionState'
    participants: CellRef<AuctionParticipants>
    minBid: coins
    highestBid: coins
    royaltyBps: uint16
    endTime: uint32
    resolved: boolean
}

export const AuctionState = {
    create(args: {
        participants: CellRef<AuctionParticipants>
        minBid: coins
        highestBid: coins
        royaltyBps: uint16
        endTime: uint32
        resolved: boolean
    }): AuctionState {
        return {
            $: 'AuctionState',
            ...args
        }
    },
    fromSlice(s: c.Slice): AuctionState {
        return {
            $: 'AuctionState',
            participants: loadCellRef<AuctionParticipants>(s, AuctionParticipants.fromSlice),
            minBid: s.loadCoins(),
            highestBid: s.loadCoins(),
            royaltyBps: s.loadUintBig(16),
            endTime: s.loadUintBig(32),
            resolved: s.loadBoolean(),
        }
    },
    store(self: AuctionState, b: c.Builder): void {
        storeCellRef<AuctionParticipants>(self.participants, b, AuctionParticipants.store);
        b.storeCoins(self.minBid);
        b.storeCoins(self.highestBid);
        b.storeUint(self.royaltyBps, 16);
        b.storeUint(self.endTime, 32);
        b.storeBit(self.resolved);
    },
    toCell(self: AuctionState): c.Cell {
        return makeCellFrom<AuctionState>(self, AuctionState.store);
    }
}

/**
 > struct EscrowParticipants {
 >     nftAddress: address
 >     sellerAddress: address
 >     expectedBuyerOrBidder: address
 > }
 */
export interface EscrowParticipants {
    readonly $: 'EscrowParticipants'
    nftAddress: c.Address
    sellerAddress: c.Address
    expectedBuyerOrBidder: c.Address
}

export const EscrowParticipants = {
    create(args: {
        nftAddress: c.Address
        sellerAddress: c.Address
        expectedBuyerOrBidder: c.Address
    }): EscrowParticipants {
        return {
            $: 'EscrowParticipants',
            ...args
        }
    },
    fromSlice(s: c.Slice): EscrowParticipants {
        return {
            $: 'EscrowParticipants',
            nftAddress: s.loadAddress(),
            sellerAddress: s.loadAddress(),
            expectedBuyerOrBidder: s.loadAddress(),
        }
    },
    store(self: EscrowParticipants, b: c.Builder): void {
        b.storeAddress(self.nftAddress);
        b.storeAddress(self.sellerAddress);
        b.storeAddress(self.expectedBuyerOrBidder);
    },
    toCell(self: EscrowParticipants): c.Cell {
        return makeCellFrom<EscrowParticipants>(self, EscrowParticipants.store);
    }
}

/**
 > struct EscrowLock {
 >     participants: Cell<EscrowParticipants>
 >     lockedAmount: coins
 >     createdAt: uint32
 > }
 */
export interface EscrowLock {
    readonly $: 'EscrowLock'
    participants: CellRef<EscrowParticipants>
    lockedAmount: coins
    createdAt: uint32
}

export const EscrowLock = {
    create(args: {
        participants: CellRef<EscrowParticipants>
        lockedAmount: coins
        createdAt: uint32
    }): EscrowLock {
        return {
            $: 'EscrowLock',
            ...args
        }
    },
    fromSlice(s: c.Slice): EscrowLock {
        return {
            $: 'EscrowLock',
            participants: loadCellRef<EscrowParticipants>(s, EscrowParticipants.fromSlice),
            lockedAmount: s.loadCoins(),
            createdAt: s.loadUintBig(32),
        }
    },
    store(self: EscrowLock, b: c.Builder): void {
        storeCellRef<EscrowParticipants>(self.participants, b, EscrowParticipants.store);
        b.storeCoins(self.lockedAmount);
        b.storeUint(self.createdAt, 32);
    },
    toCell(self: EscrowLock): c.Cell {
        return makeCellFrom<EscrowLock>(self, EscrowLock.store);
    }
}

/**
 > struct TonJamMarketplaceStorage {
 >     adminAddress: address
 >     feeDestination: address
 >     feeBps: uint16
 >     paused: bool
 >     totalEscrowGrams: coins
 >     listings: map<address, SaleListing>
 >     auctions: map<address, AuctionState>
 >     escrows: map<address, EscrowLock>
 > }
 */
export interface TonJamMarketplaceStorage {
    readonly $: 'TonJamMarketplaceStorage'
    adminAddress: c.Address
    feeDestination: c.Address
    feeBps: uint16
    paused: boolean
    totalEscrowGrams: coins
    listings: c.Dictionary<c.Address, SaleListing>
    auctions: c.Dictionary<c.Address, AuctionState>
    escrows: c.Dictionary<c.Address, EscrowLock>
}

export const TonJamMarketplaceStorage = {
    create(args: {
        adminAddress: c.Address
        feeDestination: c.Address
        feeBps: uint16
        paused: boolean
        totalEscrowGrams: coins
        listings: c.Dictionary<c.Address, SaleListing>
        auctions: c.Dictionary<c.Address, AuctionState>
        escrows: c.Dictionary<c.Address, EscrowLock>
    }): TonJamMarketplaceStorage {
        return {
            $: 'TonJamMarketplaceStorage',
            ...args
        }
    },
    fromSlice(s: c.Slice): TonJamMarketplaceStorage {
        return {
            $: 'TonJamMarketplaceStorage',
            adminAddress: s.loadAddress(),
            feeDestination: s.loadAddress(),
            feeBps: s.loadUintBig(16),
            paused: s.loadBoolean(),
            totalEscrowGrams: s.loadCoins(),
            listings: c.Dictionary.load<c.Address, SaleListing>(c.Dictionary.Keys.Address(), createDictionaryValue<SaleListing>(SaleListing.fromSlice, SaleListing.store), s),
            auctions: c.Dictionary.load<c.Address, AuctionState>(c.Dictionary.Keys.Address(), createDictionaryValue<AuctionState>(AuctionState.fromSlice, AuctionState.store), s),
            escrows: c.Dictionary.load<c.Address, EscrowLock>(c.Dictionary.Keys.Address(), createDictionaryValue<EscrowLock>(EscrowLock.fromSlice, EscrowLock.store), s),
        }
    },
    store(self: TonJamMarketplaceStorage, b: c.Builder): void {
        b.storeAddress(self.adminAddress);
        b.storeAddress(self.feeDestination);
        b.storeUint(self.feeBps, 16);
        b.storeBit(self.paused);
        b.storeCoins(self.totalEscrowGrams);
        b.storeDict<c.Address, SaleListing>(self.listings, c.Dictionary.Keys.Address(), createDictionaryValue<SaleListing>(SaleListing.fromSlice, SaleListing.store));
        b.storeDict<c.Address, AuctionState>(self.auctions, c.Dictionary.Keys.Address(), createDictionaryValue<AuctionState>(AuctionState.fromSlice, AuctionState.store));
        b.storeDict<c.Address, EscrowLock>(self.escrows, c.Dictionary.Keys.Address(), createDictionaryValue<EscrowLock>(EscrowLock.fromSlice, EscrowLock.store));
    },
    toCell(self: TonJamMarketplaceStorage): c.Cell {
        return makeCellFrom<TonJamMarketplaceStorage>(self, TonJamMarketplaceStorage.store);
    }
}

/**
 > struct PayloadInRef {
 >     value: Cell<RemainingBitsAndRefs>
 > }
 */
export interface PayloadInRef {
    readonly $: 'PayloadInRef'
    value: CellRef<RemainingBitsAndRefs>
}

export const PayloadInRef = {
    create(args: {
        value: CellRef<RemainingBitsAndRefs>
    }): PayloadInRef {
        return {
            $: 'PayloadInRef',
            ...args
        }
    },
    fromSlice(s: c.Slice): PayloadInRef {
        return {
            $: 'PayloadInRef',
            value: loadCellRef<RemainingBitsAndRefs>(s, loadTolkRemaining),
        }
    },
    store(self: PayloadInRef, b: c.Builder): void {
        storeCellRef<RemainingBitsAndRefs>(self.value, b, storeTolkRemaining);
    },
    toCell(self: PayloadInRef): c.Cell {
        return makeCellFrom<PayloadInRef>(self, PayloadInRef.store);
    }
}

/**
 > type ForwardPayload = PayloadInRef | RemainingBitsAndRefs
 */
export type ForwardPayload =
    | PayloadInRef
    | { $: 'RemainingBitsAndRefs', value: RemainingBitsAndRefs }

export const ForwardPayload = {
    fromSlice(s: c.Slice): ForwardPayload {
        return s.loadBoolean() ? { $: 'RemainingBitsAndRefs', value: loadTolkRemaining(s) } : PayloadInRef.fromSlice(s);
    },
    store(self: ForwardPayload, b: c.Builder): void {
        switch (self.$) {
            case 'PayloadInRef':
                b.storeUint(0b0, 1);
                PayloadInRef.store(self, b);
                break;
            case 'RemainingBitsAndRefs':
                b.storeUint(0b1, 1);
                storeTolkRemaining(self.value, b);
                break;
        }
    },
    toCell(self: ForwardPayload): c.Cell {
        return makeCellFrom<ForwardPayload>(self, ForwardPayload.store);
    }
}

/**
 > struct (0x5fcc3d14) TransferNft {
 >     queryId: uint64
 >     newOwner: address
 >     responseDestination: address?
 >     customPayload: cell?
 >     forwardAmount: coins
 >     forwardPayload: ForwardPayload
 > }
 */
export interface TransferNft {
    readonly $: 'TransferNft'
    queryId: uint64
    newOwner: c.Address
    responseDestination: c.Address | null
    customPayload: c.Cell | null
    forwardAmount: coins
    forwardPayload: ForwardPayload
}

export const TransferNft = {
    PREFIX: 0x5fcc3d14,

    create(args: {
        queryId: uint64
        newOwner: c.Address
        responseDestination: c.Address | null
        customPayload: c.Cell | null
        forwardAmount: coins
        forwardPayload: ForwardPayload
    }): TransferNft {
        return {
            $: 'TransferNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): TransferNft {
        loadAndCheckPrefix32(s, 0x5fcc3d14, 'TransferNft');
        return {
            $: 'TransferNft',
            queryId: s.loadUintBig(64),
            newOwner: s.loadAddress(),
            responseDestination: s.loadMaybeAddress(),
            customPayload: s.loadBoolean() ? s.loadRef() : null,
            forwardAmount: s.loadCoins(),
            forwardPayload: ForwardPayload.fromSlice(s),
        }
    },
    store(self: TransferNft, b: c.Builder): void {
        b.storeUint(0x5fcc3d14, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.newOwner);
        b.storeAddress(self.responseDestination);
        storeTolkNullable<c.Cell>(self.customPayload, b,
            (v,b) => b.storeRef(v)
        );
        b.storeCoins(self.forwardAmount);
        ForwardPayload.store(self.forwardPayload, b);
    },
    toCell(self: TransferNft): c.Cell {
        return makeCellFrom<TransferNft>(self, TransferNft.store);
    }
}

/**
 > struct (0x05138d91) OwnershipAssigned {
 >     queryId: uint64
 >     prevOwner: address
 >     forwardPayload: ForwardPayload
 > }
 */
export interface OwnershipAssigned {
    readonly $: 'OwnershipAssigned'
    queryId: uint64
    prevOwner: c.Address
    forwardPayload: ForwardPayload
}

export const OwnershipAssigned = {
    PREFIX: 0x05138d91,

    create(args: {
        queryId: uint64
        prevOwner: c.Address
        forwardPayload: ForwardPayload
    }): OwnershipAssigned {
        return {
            $: 'OwnershipAssigned',
            ...args
        }
    },
    fromSlice(s: c.Slice): OwnershipAssigned {
        loadAndCheckPrefix32(s, 0x05138d91, 'OwnershipAssigned');
        return {
            $: 'OwnershipAssigned',
            queryId: s.loadUintBig(64),
            prevOwner: s.loadAddress(),
            forwardPayload: ForwardPayload.fromSlice(s),
        }
    },
    store(self: OwnershipAssigned, b: c.Builder): void {
        b.storeUint(0x05138d91, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.prevOwner);
        ForwardPayload.store(self.forwardPayload, b);
    },
    toCell(self: OwnershipAssigned): c.Cell {
        return makeCellFrom<OwnershipAssigned>(self, OwnershipAssigned.store);
    }
}

/**
 > struct (0xd53276db) Excesses {
 >     queryId: uint64
 > }
 */
export interface Excesses {
    readonly $: 'Excesses'
    queryId: uint64
}

export const Excesses = {
    PREFIX: 0xd53276db,

    create(args: {
        queryId: uint64
    }): Excesses {
        return {
            $: 'Excesses',
            ...args
        }
    },
    fromSlice(s: c.Slice): Excesses {
        loadAndCheckPrefix32(s, 0xd53276db, 'Excesses');
        return {
            $: 'Excesses',
            queryId: s.loadUintBig(64),
        }
    },
    store(self: Excesses, b: c.Builder): void {
        b.storeUint(0xd53276db, 32);
        b.storeUint(self.queryId, 64);
    },
    toCell(self: Excesses): c.Cell {
        return makeCellFrom<Excesses>(self, Excesses.store);
    }
}

/**
 > struct (0x06b34714) BuyNft {
 >     queryId: uint64
 >     nftAddress: address
 > }
 */
export interface BuyNft {
    readonly $: 'BuyNft'
    queryId: uint64
    nftAddress: c.Address
}

export const BuyNft = {
    PREFIX: 0x06b34714,

    create(args: {
        queryId: uint64
        nftAddress: c.Address
    }): BuyNft {
        return {
            $: 'BuyNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): BuyNft {
        loadAndCheckPrefix32(s, 0x06b34714, 'BuyNft');
        return {
            $: 'BuyNft',
            queryId: s.loadUintBig(64),
            nftAddress: s.loadAddress(),
        }
    },
    store(self: BuyNft, b: c.Builder): void {
        b.storeUint(0x06b34714, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.nftAddress);
    },
    toCell(self: BuyNft): c.Cell {
        return makeCellFrom<BuyNft>(self, BuyNft.store);
    }
}

/**
 > struct (0x530c391d) CancelSale {
 >     queryId: uint64
 >     nftAddress: address
 > }
 */
export interface CancelSale {
    readonly $: 'CancelSale'
    queryId: uint64
    nftAddress: c.Address
}

export const CancelSale = {
    PREFIX: 0x530c391d,

    create(args: {
        queryId: uint64
        nftAddress: c.Address
    }): CancelSale {
        return {
            $: 'CancelSale',
            ...args
        }
    },
    fromSlice(s: c.Slice): CancelSale {
        loadAndCheckPrefix32(s, 0x530c391d, 'CancelSale');
        return {
            $: 'CancelSale',
            queryId: s.loadUintBig(64),
            nftAddress: s.loadAddress(),
        }
    },
    store(self: CancelSale, b: c.Builder): void {
        b.storeUint(0x530c391d, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.nftAddress);
    },
    toCell(self: CancelSale): c.Cell {
        return makeCellFrom<CancelSale>(self, CancelSale.store);
    }
}

/**
 > struct (0x4a1d5e91) StartAuction {
 >     queryId: uint64
 >     nftAddress: address
 >     creatorAddress: address
 >     minBid: coins
 >     royaltyBps: uint16
 >     durationSeconds: uint32
 > }
 */
export interface StartAuction {
    readonly $: 'StartAuction'
    queryId: uint64
    nftAddress: c.Address
    creatorAddress: c.Address
    minBid: coins
    royaltyBps: uint16
    durationSeconds: uint32
}

export const StartAuction = {
    PREFIX: 0x4a1d5e91,

    create(args: {
        queryId: uint64
        nftAddress: c.Address
        creatorAddress: c.Address
        minBid: coins
        royaltyBps: uint16
        durationSeconds: uint32
    }): StartAuction {
        return {
            $: 'StartAuction',
            ...args
        }
    },
    fromSlice(s: c.Slice): StartAuction {
        loadAndCheckPrefix32(s, 0x4a1d5e91, 'StartAuction');
        return {
            $: 'StartAuction',
            queryId: s.loadUintBig(64),
            nftAddress: s.loadAddress(),
            creatorAddress: s.loadAddress(),
            minBid: s.loadCoins(),
            royaltyBps: s.loadUintBig(16),
            durationSeconds: s.loadUintBig(32),
        }
    },
    store(self: StartAuction, b: c.Builder): void {
        b.storeUint(0x4a1d5e91, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.nftAddress);
        b.storeAddress(self.creatorAddress);
        b.storeCoins(self.minBid);
        b.storeUint(self.royaltyBps, 16);
        b.storeUint(self.durationSeconds, 32);
    },
    toCell(self: StartAuction): c.Cell {
        return makeCellFrom<StartAuction>(self, StartAuction.store);
    }
}

/**
 > struct (0x2f81c409) PlaceBid {
 >     queryId: uint64
 >     nftAddress: address
 > }
 */
export interface PlaceBid {
    readonly $: 'PlaceBid'
    queryId: uint64
    nftAddress: c.Address
}

export const PlaceBid = {
    PREFIX: 0x2f81c409,

    create(args: {
        queryId: uint64
        nftAddress: c.Address
    }): PlaceBid {
        return {
            $: 'PlaceBid',
            ...args
        }
    },
    fromSlice(s: c.Slice): PlaceBid {
        loadAndCheckPrefix32(s, 0x2f81c409, 'PlaceBid');
        return {
            $: 'PlaceBid',
            queryId: s.loadUintBig(64),
            nftAddress: s.loadAddress(),
        }
    },
    store(self: PlaceBid, b: c.Builder): void {
        b.storeUint(0x2f81c409, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.nftAddress);
    },
    toCell(self: PlaceBid): c.Cell {
        return makeCellFrom<PlaceBid>(self, PlaceBid.store);
    }
}

/**
 > struct (0x91e4a712) ResolveAuction {
 >     queryId: uint64
 >     nftAddress: address
 > }
 */
export interface ResolveAuction {
    readonly $: 'ResolveAuction'
    queryId: uint64
    nftAddress: c.Address
}

export const ResolveAuction = {
    PREFIX: 0x91e4a712,

    create(args: {
        queryId: uint64
        nftAddress: c.Address
    }): ResolveAuction {
        return {
            $: 'ResolveAuction',
            ...args
        }
    },
    fromSlice(s: c.Slice): ResolveAuction {
        loadAndCheckPrefix32(s, 0x91e4a712, 'ResolveAuction');
        return {
            $: 'ResolveAuction',
            queryId: s.loadUintBig(64),
            nftAddress: s.loadAddress(),
        }
    },
    store(self: ResolveAuction, b: c.Builder): void {
        b.storeUint(0x91e4a712, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.nftAddress);
    },
    toCell(self: ResolveAuction): c.Cell {
        return makeCellFrom<ResolveAuction>(self, ResolveAuction.store);
    }
}

/**
 > struct (0x77b12c01) SetMarketplacePaused {
 >     queryId: uint64
 >     paused: bool
 > }
 */
export interface SetMarketplacePaused {
    readonly $: 'SetMarketplacePaused'
    queryId: uint64
    paused: boolean
}

export const SetMarketplacePaused = {
    PREFIX: 0x77b12c01,

    create(args: {
        queryId: uint64
        paused: boolean
    }): SetMarketplacePaused {
        return {
            $: 'SetMarketplacePaused',
            ...args
        }
    },
    fromSlice(s: c.Slice): SetMarketplacePaused {
        loadAndCheckPrefix32(s, 0x77b12c01, 'SetMarketplacePaused');
        return {
            $: 'SetMarketplacePaused',
            queryId: s.loadUintBig(64),
            paused: s.loadBoolean(),
        }
    },
    store(self: SetMarketplacePaused, b: c.Builder): void {
        b.storeUint(0x77b12c01, 32);
        b.storeUint(self.queryId, 64);
        b.storeBit(self.paused);
    },
    toCell(self: SetMarketplacePaused): c.Cell {
        return makeCellFrom<SetMarketplacePaused>(self, SetMarketplacePaused.store);
    }
}

/**
 > struct (0x82c09d15) UpdateMarketplaceFee {
 >     queryId: uint64
 >     newFeeBps: uint16
 >     newFeeDestination: address
 > }
 */
export interface UpdateMarketplaceFee {
    readonly $: 'UpdateMarketplaceFee'
    queryId: uint64
    newFeeBps: uint16
    newFeeDestination: c.Address
}

export const UpdateMarketplaceFee = {
    PREFIX: 0x82c09d15,

    create(args: {
        queryId: uint64
        newFeeBps: uint16
        newFeeDestination: c.Address
    }): UpdateMarketplaceFee {
        return {
            $: 'UpdateMarketplaceFee',
            ...args
        }
    },
    fromSlice(s: c.Slice): UpdateMarketplaceFee {
        loadAndCheckPrefix32(s, 0x82c09d15, 'UpdateMarketplaceFee');
        return {
            $: 'UpdateMarketplaceFee',
            queryId: s.loadUintBig(64),
            newFeeBps: s.loadUintBig(16),
            newFeeDestination: s.loadAddress(),
        }
    },
    store(self: UpdateMarketplaceFee, b: c.Builder): void {
        b.storeUint(0x82c09d15, 32);
        b.storeUint(self.queryId, 64);
        b.storeUint(self.newFeeBps, 16);
        b.storeAddress(self.newFeeDestination);
    },
    toCell(self: UpdateMarketplaceFee): c.Cell {
        return makeCellFrom<UpdateMarketplaceFee>(self, UpdateMarketplaceFee.store);
    }
}

// ————————————————————————————————————————————
//    class TonJamMarketplace
//

interface ExtraSendOptions {
    bounce?: boolean                    // default: false
    sendMode?: SendMode                 // default: SendMode.PAY_GAS_SEPARATELY
    extraCurrencies?: c.ExtraCurrency   // default: empty dict
}

interface DeployedAddrOptions {
    workchain?: number                  // default: 0 (basechain)
    toShard?: { fixedPrefixLength: number; closeTo: c.Address }
    overrideContractCode?: c.Cell
}

function calculateDeployedAddress(code: c.Cell, data: c.Cell, options: DeployedAddrOptions): c.Address {
    const stateInitCell = beginCell().store(c.storeStateInit({
        code,
        data,
        splitDepth: options.toShard?.fixedPrefixLength,
        special: null,
        libraries: null,
    })).endCell();

    let addrHash = stateInitCell.hash();
    if (options.toShard) {
        const shardDepth = options.toShard.fixedPrefixLength;
        addrHash = beginCell()
            .storeBits(new c.BitString(options.toShard.closeTo.hash, 0, shardDepth))
            .storeBits(new c.BitString(stateInitCell.hash(), shardDepth, 256 - shardDepth))
            .endCell()
            .beginParse().loadBuffer(32);
    }

    return new c.Address(options.workchain ?? 0, addrHash);
}

export class TonJamMarketplace implements c.Contract {
    static CodeCell = c.Cell.fromBase64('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');

    static Errors = {
        'ErrorCode.OnlyAdmin': 333,
        'ErrorCode.ContractPaused': 336,
        'ErrorCode.InvalidFeeBps': 600,
        'ErrorCode.InvalidPrice': 601,
        'ErrorCode.ListingNotFound': 602,
        'ErrorCode.ListingAlreadyExists': 603,
        'ErrorCode.SellerCannotBuyOwnNft': 604,
        'ErrorCode.InsufficientPayment': 605,
        'ErrorCode.OnlySellerCanCancel': 606,
        'ErrorCode.AuctionNotFound': 607,
        'ErrorCode.AuctionAlreadyExists': 608,
        'ErrorCode.AuctionNotActive': 609,
        'ErrorCode.AuctionEnded': 610,
        'ErrorCode.AuctionStillActive': 611,
        'ErrorCode.SellerCannotBid': 612,
        'ErrorCode.BidTooLow': 613,
        'ErrorCode.InvalidDuration': 614,
    }

    readonly address: c.Address
    readonly init: { code: c.Cell, data: c.Cell } | undefined

    protected constructor(address: c.Address, init?: { code: c.Cell, data: c.Cell }) {
        this.address = address;
        this.init = init;
    }

    static fromAddress(address: c.Address) {
        return new TonJamMarketplace(address);
    }

    static fromStorage(emptyStorage: {
        adminAddress: c.Address
        feeDestination: c.Address
        feeBps: uint16
        paused: boolean
        totalEscrowGrams: coins
        listings: c.Dictionary<c.Address, SaleListing>
        auctions: c.Dictionary<c.Address, AuctionState>
        escrows: c.Dictionary<c.Address, EscrowLock>
    }, deployedOptions?: DeployedAddrOptions) {
        const initialState = {
            code: deployedOptions?.overrideContractCode ?? TonJamMarketplace.CodeCell,
            data: TonJamMarketplaceStorage.toCell(TonJamMarketplaceStorage.create(emptyStorage)),
        };
        const address = calculateDeployedAddress(initialState.code, initialState.data, deployedOptions ?? {});
        return new TonJamMarketplace(address, initialState);
    }

    static createCellOfOwnershipAssigned(body: {
        queryId: uint64
        prevOwner: c.Address
        forwardPayload: ForwardPayload
    }) {
        return OwnershipAssigned.toCell(OwnershipAssigned.create(body));
    }

    static createCellOfBuyNft(body: {
        queryId: uint64
        nftAddress: c.Address
    }) {
        return BuyNft.toCell(BuyNft.create(body));
    }

    static createCellOfCancelSale(body: {
        queryId: uint64
        nftAddress: c.Address
    }) {
        return CancelSale.toCell(CancelSale.create(body));
    }

    static createCellOfStartAuction(body: {
        queryId: uint64
        nftAddress: c.Address
        creatorAddress: c.Address
        minBid: coins
        royaltyBps: uint16
        durationSeconds: uint32
    }) {
        return StartAuction.toCell(StartAuction.create(body));
    }

    static createCellOfPlaceBid(body: {
        queryId: uint64
        nftAddress: c.Address
    }) {
        return PlaceBid.toCell(PlaceBid.create(body));
    }

    static createCellOfResolveAuction(body: {
        queryId: uint64
        nftAddress: c.Address
    }) {
        return ResolveAuction.toCell(ResolveAuction.create(body));
    }

    static createCellOfSetMarketplacePaused(body: {
        queryId: uint64
        paused: boolean
    }) {
        return SetMarketplacePaused.toCell(SetMarketplacePaused.create(body));
    }

    static createCellOfUpdateMarketplaceFee(body: {
        queryId: uint64
        newFeeBps: uint16
        newFeeDestination: c.Address
    }) {
        return UpdateMarketplaceFee.toCell(UpdateMarketplaceFee.create(body));
    }

    static createCellOfExcesses(body: {
        queryId: uint64
    }) {
        return Excesses.toCell(Excesses.create(body));
    }

    async sendDeploy(provider: ContractProvider, via: Sender, msgValue: coins, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: c.Cell.EMPTY,
            ...extraOptions
        });
    }

    async sendOwnershipAssigned(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        prevOwner: c.Address
        forwardPayload: ForwardPayload
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: OwnershipAssigned.toCell(OwnershipAssigned.create(body)),
            ...extraOptions
        });
    }

    async sendBuyNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        nftAddress: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: BuyNft.toCell(BuyNft.create(body)),
            ...extraOptions
        });
    }

    async sendCancelSale(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        nftAddress: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: CancelSale.toCell(CancelSale.create(body)),
            ...extraOptions
        });
    }

    async sendStartAuction(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        nftAddress: c.Address
        creatorAddress: c.Address
        minBid: coins
        royaltyBps: uint16
        durationSeconds: uint32
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: StartAuction.toCell(StartAuction.create(body)),
            ...extraOptions
        });
    }

    async sendPlaceBid(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        nftAddress: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: PlaceBid.toCell(PlaceBid.create(body)),
            ...extraOptions
        });
    }

    async sendResolveAuction(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        nftAddress: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: ResolveAuction.toCell(ResolveAuction.create(body)),
            ...extraOptions
        });
    }

    async sendSetMarketplacePaused(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        paused: boolean
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: SetMarketplacePaused.toCell(SetMarketplacePaused.create(body)),
            ...extraOptions
        });
    }

    async sendUpdateMarketplaceFee(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        newFeeBps: uint16
        newFeeDestination: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: UpdateMarketplaceFee.toCell(UpdateMarketplaceFee.create(body)),
            ...extraOptions
        });
    }

    async sendExcesses(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: Excesses.toCell(Excesses.create(body)),
            ...extraOptions
        });
    }

    async getListing(provider: ContractProvider, nftAddress: c.Address): Promise<[
        boolean,
        c.Address | null,
        c.Address | null,
        coins,
        uint16,
    ]> {
        const r = StackReader.fromGetMethod(5, await provider.get('get_listing', [
            { type: 'slice', cell: makeCellFrom<c.Address>(nftAddress,
                (v,b) => b.storeAddress(v)
            ) },
        ]));
        return [
            r.readBoolean(),
            r.readNullable<c.Address>(
                (r) => r.readSlice().loadAddress()
            ),
            r.readNullable<c.Address>(
                (r) => r.readSlice().loadAddress()
            ),
            r.readBigInt(),
            r.readBigInt(),
        ];
    }

    async getAuction(provider: ContractProvider, nftAddress: c.Address): Promise<[
        boolean,
        c.Address | null,
        coins,
        c.Address | null,
        uint32,
    ]> {
        const r = StackReader.fromGetMethod(5, await provider.get('get_auction', [
            { type: 'slice', cell: makeCellFrom<c.Address>(nftAddress,
                (v,b) => b.storeAddress(v)
            ) },
        ]));
        return [
            r.readBoolean(),
            r.readNullable<c.Address>(
                (r) => r.readSlice().loadAddress()
            ),
            r.readBigInt(),
            r.readNullable<c.Address>(
                (r) => r.readSlice().loadAddress()
            ),
            r.readBigInt(),
        ];
    }

    async getMarketplaceData(provider: ContractProvider): Promise<[
        c.Address,
        c.Address,
        uint16,
        boolean,
        coins,
    ]> {
        const r = StackReader.fromGetMethod(5, await provider.get('get_marketplace_data', []));
        return [
            r.readSlice().loadAddress(),
            r.readSlice().loadAddress(),
            r.readBigInt(),
            r.readBoolean(),
            r.readBigInt(),
        ];
    }
}
