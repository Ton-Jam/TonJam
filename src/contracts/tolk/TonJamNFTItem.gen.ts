// AUTO-GENERATED, do not edit
// It's a TypeScript wrapper for a TonJamNFTItem contract in Tolk.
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
type uint256 = bigint

/**
 > struct NftProvenanceAndStaking {
 >     originalOwner: address
 >     creatorAddress: address
 >     royaltyBps: uint16
 >     isStaked: bool
 >     stakedAt: uint32
 >     lockPeriod: uint32
 >     rewardPerSecondNano: coins
 >     lastClaimAt: uint32
 > }
 */
export interface NftProvenanceAndStaking {
    readonly $: 'NftProvenanceAndStaking'
    originalOwner: c.Address
    creatorAddress: c.Address
    royaltyBps: uint16
    isStaked: boolean
    stakedAt: uint32
    lockPeriod: uint32
    rewardPerSecondNano: coins
    lastClaimAt: uint32
}

export const NftProvenanceAndStaking = {
    create(args: {
        originalOwner: c.Address
        creatorAddress: c.Address
        royaltyBps: uint16
        isStaked: boolean
        stakedAt: uint32
        lockPeriod: uint32
        rewardPerSecondNano: coins
        lastClaimAt: uint32
    }): NftProvenanceAndStaking {
        return {
            $: 'NftProvenanceAndStaking',
            ...args
        }
    },
    fromSlice(s: c.Slice): NftProvenanceAndStaking {
        return {
            $: 'NftProvenanceAndStaking',
            originalOwner: s.loadAddress(),
            creatorAddress: s.loadAddress(),
            royaltyBps: s.loadUintBig(16),
            isStaked: s.loadBoolean(),
            stakedAt: s.loadUintBig(32),
            lockPeriod: s.loadUintBig(32),
            rewardPerSecondNano: s.loadCoins(),
            lastClaimAt: s.loadUintBig(32),
        }
    },
    store(self: NftProvenanceAndStaking, b: c.Builder): void {
        b.storeAddress(self.originalOwner);
        b.storeAddress(self.creatorAddress);
        b.storeUint(self.royaltyBps, 16);
        b.storeBit(self.isStaked);
        b.storeUint(self.stakedAt, 32);
        b.storeUint(self.lockPeriod, 32);
        b.storeCoins(self.rewardPerSecondNano);
        b.storeUint(self.lastClaimAt, 32);
    },
    toCell(self: NftProvenanceAndStaking): c.Cell {
        return makeCellFrom<NftProvenanceAndStaking>(self, NftProvenanceAndStaking.store);
    }
}

/**
 > struct NftItemStorage {
 >     index: uint64
 >     collectionAddress: address
 >     ownerAddress: address?
 >     content: cell?
 >     provenanceAndStaking: Cell<NftProvenanceAndStaking>?
 > }
 */
export interface NftItemStorage {
    readonly $: 'NftItemStorage'
    index: uint64
    collectionAddress: c.Address
    ownerAddress: c.Address | null
    content: c.Cell | null
    provenanceAndStaking: CellRef<NftProvenanceAndStaking> | null
}

export const NftItemStorage = {
    create(args: {
        index: uint64
        collectionAddress: c.Address
        ownerAddress: c.Address | null
        content: c.Cell | null
        provenanceAndStaking: CellRef<NftProvenanceAndStaking> | null
    }): NftItemStorage {
        return {
            $: 'NftItemStorage',
            ...args
        }
    },
    fromSlice(s: c.Slice): NftItemStorage {
        return {
            $: 'NftItemStorage',
            index: s.loadUintBig(64),
            collectionAddress: s.loadAddress(),
            ownerAddress: s.loadMaybeAddress(),
            content: s.loadBoolean() ? s.loadRef() : null,
            provenanceAndStaking: s.loadBoolean() ? loadCellRef<NftProvenanceAndStaking>(s, NftProvenanceAndStaking.fromSlice) : null,
        }
    },
    store(self: NftItemStorage, b: c.Builder): void {
        b.storeUint(self.index, 64);
        b.storeAddress(self.collectionAddress);
        b.storeAddress(self.ownerAddress);
        storeTolkNullable<c.Cell>(self.content, b,
            (v,b) => b.storeRef(v)
        );
        storeTolkNullable<CellRef<NftProvenanceAndStaking>>(self.provenanceAndStaking, b,
            (v,b) => storeCellRef<NftProvenanceAndStaking>(v, b, NftProvenanceAndStaking.store)
        );
    },
    toCell(self: NftItemStorage): c.Cell {
        return makeCellFrom<NftItemStorage>(self, NftItemStorage.store);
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
 > struct (0x2fcb26a2) GetStaticData {
 >     queryId: uint64
 > }
 */
export interface GetStaticData {
    readonly $: 'GetStaticData'
    queryId: uint64
}

export const GetStaticData = {
    PREFIX: 0x2fcb26a2,

    create(args: {
        queryId: uint64
    }): GetStaticData {
        return {
            $: 'GetStaticData',
            ...args
        }
    },
    fromSlice(s: c.Slice): GetStaticData {
        loadAndCheckPrefix32(s, 0x2fcb26a2, 'GetStaticData');
        return {
            $: 'GetStaticData',
            queryId: s.loadUintBig(64),
        }
    },
    store(self: GetStaticData, b: c.Builder): void {
        b.storeUint(0x2fcb26a2, 32);
        b.storeUint(self.queryId, 64);
    },
    toCell(self: GetStaticData): c.Cell {
        return makeCellFrom<GetStaticData>(self, GetStaticData.store);
    }
}

/**
 > struct (0x8b771735) ResponseStaticData {
 >     queryId: uint64
 >     index: uint256
 >     collection: address
 > }
 */
export interface ResponseStaticData {
    readonly $: 'ResponseStaticData'
    queryId: uint64
    index: uint256
    collection: c.Address
}

export const ResponseStaticData = {
    PREFIX: 0x8b771735,

    create(args: {
        queryId: uint64
        index: uint256
        collection: c.Address
    }): ResponseStaticData {
        return {
            $: 'ResponseStaticData',
            ...args
        }
    },
    fromSlice(s: c.Slice): ResponseStaticData {
        loadAndCheckPrefix32(s, 0x8b771735, 'ResponseStaticData');
        return {
            $: 'ResponseStaticData',
            queryId: s.loadUintBig(64),
            index: s.loadUintBig(256),
            collection: s.loadAddress(),
        }
    },
    store(self: ResponseStaticData, b: c.Builder): void {
        b.storeUint(0x8b771735, 32);
        b.storeUint(self.queryId, 64);
        b.storeUint(self.index, 256);
        b.storeAddress(self.collection);
    },
    toCell(self: ResponseStaticData): c.Cell {
        return makeCellFrom<ResponseStaticData>(self, ResponseStaticData.store);
    }
}

/**
 > struct (0x5a2d67ef) StakeNft {
 >     queryId: uint64
 >     lockPeriod: uint32
 > }
 */
export interface StakeNft {
    readonly $: 'StakeNft'
    queryId: uint64
    lockPeriod: uint32
}

export const StakeNft = {
    PREFIX: 0x5a2d67ef,

    create(args: {
        queryId: uint64
        lockPeriod: uint32
    }): StakeNft {
        return {
            $: 'StakeNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): StakeNft {
        loadAndCheckPrefix32(s, 0x5a2d67ef, 'StakeNft');
        return {
            $: 'StakeNft',
            queryId: s.loadUintBig(64),
            lockPeriod: s.loadUintBig(32),
        }
    },
    store(self: StakeNft, b: c.Builder): void {
        b.storeUint(0x5a2d67ef, 32);
        b.storeUint(self.queryId, 64);
        b.storeUint(self.lockPeriod, 32);
    },
    toCell(self: StakeNft): c.Cell {
        return makeCellFrom<StakeNft>(self, StakeNft.store);
    }
}

/**
 > struct (0x738d22ef) UnstakeNft {
 >     queryId: uint64
 > }
 */
export interface UnstakeNft {
    readonly $: 'UnstakeNft'
    queryId: uint64
}

export const UnstakeNft = {
    PREFIX: 0x738d22ef,

    create(args: {
        queryId: uint64
    }): UnstakeNft {
        return {
            $: 'UnstakeNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): UnstakeNft {
        loadAndCheckPrefix32(s, 0x738d22ef, 'UnstakeNft');
        return {
            $: 'UnstakeNft',
            queryId: s.loadUintBig(64),
        }
    },
    store(self: UnstakeNft, b: c.Builder): void {
        b.storeUint(0x738d22ef, 32);
        b.storeUint(self.queryId, 64);
    },
    toCell(self: UnstakeNft): c.Cell {
        return makeCellFrom<UnstakeNft>(self, UnstakeNft.store);
    }
}

/**
 > struct (0x3a19e8fc) ClaimStakingRewards {
 >     queryId: uint64
 > }
 */
export interface ClaimStakingRewards {
    readonly $: 'ClaimStakingRewards'
    queryId: uint64
}

export const ClaimStakingRewards = {
    PREFIX: 0x3a19e8fc,

    create(args: {
        queryId: uint64
    }): ClaimStakingRewards {
        return {
            $: 'ClaimStakingRewards',
            ...args
        }
    },
    fromSlice(s: c.Slice): ClaimStakingRewards {
        loadAndCheckPrefix32(s, 0x3a19e8fc, 'ClaimStakingRewards');
        return {
            $: 'ClaimStakingRewards',
            queryId: s.loadUintBig(64),
        }
    },
    store(self: ClaimStakingRewards, b: c.Builder): void {
        b.storeUint(0x3a19e8fc, 32);
        b.storeUint(self.queryId, 64);
    },
    toCell(self: ClaimStakingRewards): c.Cell {
        return makeCellFrom<ClaimStakingRewards>(self, ClaimStakingRewards.store);
    }
}

// ————————————————————————————————————————————
//    class TonJamNFTItem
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

export class TonJamNFTItem implements c.Contract {
    static CodeCell = c.Cell.fromBase64('te6ccgECDgEAA4AAART/APSkE/S88sgLAQIBYgIDAfjQ+JHyQO1E0NM/+kj6UPQE9AUibrOOXF8D+JIhxwXy4U4C+kjU1PoAMCMFyMs/UmD6UhX6VBL0APQAye1UIcIAji6LCMiLwFE42RAAAAAAAAAACM8WFPpSz4MTzsnIz4UIE/pSAfoCcc8LaszJcfsA4F8D4SXHAJJfBuAiBAIBIAoLBLIG1ywhflk1FI4rNl8DAtcLP/iSyM+SLdxc1hLLPxLL/xL6UsnIz4UIEvpScc8LbszJgED7AODXLCL+Yeik4wLXLCLRaz984wLXLCOcaRd84wLXLCHQz0fkMQUGBwgB/DP4kibHBfLhTyDQ+kgx+kgx0w8x0gDTHzHTHzH6ADHTHzHR8tH2AtM/+kj6UPQB+gDTAAGRdJXXTIEAheKBAIUhujD4J28Q+Jehggr68IBmtgihggr68ICg+JeiI8IAmPiTcPg6JKCh3iDC//LhlCULyMs/GvpSGvpUFvQAFgkAvPiSUAfHBfLhT9D6SPpI0w/SANMfMdMfMfoAMdMfMdHy0fQH0z8x1wsfIMIA8uH4+CMggScQBcj6UhT6UhnLD8+DEssfyx8B+gIVyx/JA8jLPxL6UvpUEvQA9ADJ7VQAnDD4klAGxwXy4U8E0PpI+kjTD9IA0x/TH/oA0x/RBPLh9QL4IwKgvvLh9wTI+lIT+lLLD3DPC0BY+gLLH8kDyMs/EvpS+lQS9AD0AMntVADCjlr4klAGxwXy4U8E0PpI+kjTD9IA0x/TH/oA0x/RJPLh9fgjUwG8k1ICoZIxcOLCAPLh+QfI+lIW+lIUyw8SygDLH8sfAfoCyx/JA8jLPxL6UvpUEvQA9ADJ7VTghA/y8ADm9ADJ7VQkwgCONMjPkBRONkYjzws/GPpSBsAElQXPgxLOlQXPgRLM4snIz4UIFfpSWPoCcc8LahPMyXH7ABKVECc2XwTiIW6zmfiTcPg6IbnDAJFw4o4ZyM+FCBL6UgH6AoIQ1TJ2288Liss/yXL7AOBfAwIBZgwNACW8fn9qJoaZ/9JH0oegKQt1mqmEAGOz2/tRNDTPzH6SDH6UDH0AfQFIG6SMG3g0PpI+kgx0w8x0gAx0x8x0x8x+gAx0x8x0YABjsdp7UTQ0z8x+kgx+lAx9AH0BSBulTBwcFMA4ND6SDH6SDHTDzHSANMf0x/6ADHTH9GA=');

    static Errors = {
        'ErrorCode.OnlyCollection': 334,
        'ErrorCode.OnlyOwner': 335,
        'ErrorCode.InsufficientForwardAmount': 404,
        'ErrorCode.NftAlreadyStaked': 500,
        'ErrorCode.NftNotStaked': 501,
        'ErrorCode.NftIsStaked': 502,
        'ErrorCode.StakeLockNotExpired': 503,
        'ErrorCode.InvalidLockPeriod': 504,
        'ErrorCode.NoRewardsToClaim': 505,
    }

    readonly address: c.Address
    readonly init: { code: c.Cell, data: c.Cell } | undefined

    protected constructor(address: c.Address, init?: { code: c.Cell, data: c.Cell }) {
        this.address = address;
        this.init = init;
    }

    static fromAddress(address: c.Address) {
        return new TonJamNFTItem(address);
    }

    static fromStorage(emptyStorage: {
        index: uint64
        collectionAddress: c.Address
        ownerAddress: c.Address | null
        content: c.Cell | null
        provenanceAndStaking: CellRef<NftProvenanceAndStaking> | null
    }, deployedOptions?: DeployedAddrOptions) {
        const initialState = {
            code: deployedOptions?.overrideContractCode ?? TonJamNFTItem.CodeCell,
            data: NftItemStorage.toCell(NftItemStorage.create(emptyStorage)),
        };
        const address = calculateDeployedAddress(initialState.code, initialState.data, deployedOptions ?? {});
        return new TonJamNFTItem(address, initialState);
    }

    static createCellOfTransferNft(body: {
        queryId: uint64
        newOwner: c.Address
        responseDestination: c.Address | null
        customPayload: c.Cell | null
        forwardAmount: coins
        forwardPayload: ForwardPayload
    }) {
        return TransferNft.toCell(TransferNft.create(body));
    }

    static createCellOfGetStaticData(body: {
        queryId: uint64
    }) {
        return GetStaticData.toCell(GetStaticData.create(body));
    }

    static createCellOfStakeNft(body: {
        queryId: uint64
        lockPeriod: uint32
    }) {
        return StakeNft.toCell(StakeNft.create(body));
    }

    static createCellOfUnstakeNft(body: {
        queryId: uint64
    }) {
        return UnstakeNft.toCell(UnstakeNft.create(body));
    }

    static createCellOfClaimStakingRewards(body: {
        queryId: uint64
    }) {
        return ClaimStakingRewards.toCell(ClaimStakingRewards.create(body));
    }

    async sendDeploy(provider: ContractProvider, via: Sender, msgValue: coins, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: c.Cell.EMPTY,
            ...extraOptions
        });
    }

    async sendTransferNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        newOwner: c.Address
        responseDestination: c.Address | null
        customPayload: c.Cell | null
        forwardAmount: coins
        forwardPayload: ForwardPayload
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: TransferNft.toCell(TransferNft.create(body)),
            ...extraOptions
        });
    }

    async sendGetStaticData(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: GetStaticData.toCell(GetStaticData.create(body)),
            ...extraOptions
        });
    }

    async sendStakeNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        lockPeriod: uint32
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: StakeNft.toCell(StakeNft.create(body)),
            ...extraOptions
        });
    }

    async sendUnstakeNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: UnstakeNft.toCell(UnstakeNft.create(body)),
            ...extraOptions
        });
    }

    async sendClaimStakingRewards(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: ClaimStakingRewards.toCell(ClaimStakingRewards.create(body)),
            ...extraOptions
        });
    }

    async getNftData(provider: ContractProvider): Promise<[
        boolean,
        uint256,
        c.Address,
        c.Address | null,
        c.Cell | null,
    ]> {
        const r = StackReader.fromGetMethod(5, await provider.get('get_nft_data', []));
        return [
            r.readBoolean(),
            r.readBigInt(),
            r.readSlice().loadAddress(),
            r.readNullable<c.Address>(
                (r) => r.readSlice().loadAddress()
            ),
            r.readNullable<c.Cell>(
                (r) => r.readCell()
            ),
        ];
    }

    async getStakingInfo(provider: ContractProvider): Promise<[
        boolean,
        uint32,
        uint32,
        uint32,
    ]> {
        const r = StackReader.fromGetMethod(4, await provider.get('get_staking_info', []));
        return [
            r.readBoolean(),
            r.readBigInt(),
            r.readBigInt(),
            r.readBigInt(),
        ];
    }

    async getOriginalOwner(provider: ContractProvider): Promise<c.Address | null> {
        const r = StackReader.fromGetMethod(1, await provider.get('get_original_owner', []));
        return r.readNullable<c.Address>(
            (r) => r.readSlice().loadAddress()
        );
    }
}
