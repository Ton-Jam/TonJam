// AUTO-GENERATED, do not edit
// It's a TypeScript wrapper for a TonJamCollection contract in Tolk.
/* eslint-disable */

import * as c from '@ton/core';
import { beginCell, ContractProvider, Sender, SendMode } from '@ton/core';

// ————————————————————————————————————————————
//   predefined types and functions
//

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
}

// ————————————————————————————————————————————
//   auto-generated serializers to/from cells
//

type coins = bigint

type uint16 = bigint
type uint64 = bigint

/**
 > type SnakeString = string
 */
export type SnakeString = string

export const SnakeString = {
    fromSlice(s: c.Slice): SnakeString {
        return s.loadStringRefTail();
    },
    store(self: SnakeString, b: c.Builder): void {
        b.storeStringRefTail(self);
    },
    toCell(self: SnakeString): c.Cell {
        return makeCellFrom<SnakeString>(self, SnakeString.store);
    }
}

/**
 > struct RoyaltyParams {
 >     numerator: uint16
 >     denominator: uint16
 >     royaltyAddress: address
 > }
 */
export interface RoyaltyParams {
    readonly $: 'RoyaltyParams'
    numerator: uint16
    denominator: uint16
    royaltyAddress: c.Address
}

export const RoyaltyParams = {
    create(args: {
        numerator: uint16
        denominator: uint16
        royaltyAddress: c.Address
    }): RoyaltyParams {
        return {
            $: 'RoyaltyParams',
            ...args
        }
    },
    fromSlice(s: c.Slice): RoyaltyParams {
        return {
            $: 'RoyaltyParams',
            numerator: s.loadUintBig(16),
            denominator: s.loadUintBig(16),
            royaltyAddress: s.loadAddress(),
        }
    },
    store(self: RoyaltyParams, b: c.Builder): void {
        b.storeUint(self.numerator, 16);
        b.storeUint(self.denominator, 16);
        b.storeAddress(self.royaltyAddress);
    },
    toCell(self: RoyaltyParams): c.Cell {
        return makeCellFrom<RoyaltyParams>(self, RoyaltyParams.store);
    }
}

/**
 > struct CollectionContent {
 >     collectionMetadata: cell
 >     commonContent: SnakeString
 > }
 */
export interface CollectionContent {
    readonly $: 'CollectionContent'
    collectionMetadata: c.Cell
    commonContent: SnakeString
}

export const CollectionContent = {
    create(args: {
        collectionMetadata: c.Cell
        commonContent: SnakeString
    }): CollectionContent {
        return {
            $: 'CollectionContent',
            ...args
        }
    },
    fromSlice(s: c.Slice): CollectionContent {
        return {
            $: 'CollectionContent',
            collectionMetadata: s.loadRef(),
            commonContent: SnakeString.fromSlice(s),
        }
    },
    store(self: CollectionContent, b: c.Builder): void {
        b.storeRef(self.collectionMetadata);
        SnakeString.store(self.commonContent, b);
    },
    toCell(self: CollectionContent): c.Cell {
        return makeCellFrom<CollectionContent>(self, CollectionContent.store);
    }
}

/**
 > struct TonJamCollectionStorage {
 >     adminAddress: address
 >     nextItemIndex: uint64
 >     content: Cell<CollectionContent>
 >     nftItemCode: cell
 >     royaltyParams: Cell<RoyaltyParams>
 >     mintPaused: bool
 > }
 */
export interface TonJamCollectionStorage {
    readonly $: 'TonJamCollectionStorage'
    adminAddress: c.Address
    nextItemIndex: uint64
    content: CellRef<CollectionContent>
    nftItemCode: c.Cell
    royaltyParams: CellRef<RoyaltyParams>
    mintPaused: boolean
}

export const TonJamCollectionStorage = {
    create(args: {
        adminAddress: c.Address
        nextItemIndex: uint64
        content: CellRef<CollectionContent>
        nftItemCode: c.Cell
        royaltyParams: CellRef<RoyaltyParams>
        mintPaused: boolean
    }): TonJamCollectionStorage {
        return {
            $: 'TonJamCollectionStorage',
            ...args
        }
    },
    fromSlice(s: c.Slice): TonJamCollectionStorage {
        return {
            $: 'TonJamCollectionStorage',
            adminAddress: s.loadAddress(),
            nextItemIndex: s.loadUintBig(64),
            content: loadCellRef<CollectionContent>(s, CollectionContent.fromSlice),
            nftItemCode: s.loadRef(),
            royaltyParams: loadCellRef<RoyaltyParams>(s, RoyaltyParams.fromSlice),
            mintPaused: s.loadBoolean(),
        }
    },
    store(self: TonJamCollectionStorage, b: c.Builder): void {
        b.storeAddress(self.adminAddress);
        b.storeUint(self.nextItemIndex, 64);
        storeCellRef<CollectionContent>(self.content, b, CollectionContent.store);
        b.storeRef(self.nftItemCode);
        storeCellRef<RoyaltyParams>(self.royaltyParams, b, RoyaltyParams.store);
        b.storeBit(self.mintPaused);
    },
    toCell(self: TonJamCollectionStorage): c.Cell {
        return makeCellFrom<TonJamCollectionStorage>(self, TonJamCollectionStorage.store);
    }
}

/**
 > struct (0x693d3950) GetRoyaltyParams {
 >     queryId: uint64
 > }
 */
export interface GetRoyaltyParams {
    readonly $: 'GetRoyaltyParams'
    queryId: uint64
}

export const GetRoyaltyParams = {
    PREFIX: 0x693d3950,

    create(args: {
        queryId: uint64
    }): GetRoyaltyParams {
        return {
            $: 'GetRoyaltyParams',
            ...args
        }
    },
    fromSlice(s: c.Slice): GetRoyaltyParams {
        loadAndCheckPrefix32(s, 0x693d3950, 'GetRoyaltyParams');
        return {
            $: 'GetRoyaltyParams',
            queryId: s.loadUintBig(64),
        }
    },
    store(self: GetRoyaltyParams, b: c.Builder): void {
        b.storeUint(0x693d3950, 32);
        b.storeUint(self.queryId, 64);
    },
    toCell(self: GetRoyaltyParams): c.Cell {
        return makeCellFrom<GetRoyaltyParams>(self, GetRoyaltyParams.store);
    }
}

/**
 > struct (0xa8cb00ad) ReportRoyaltyParams {
 >     queryId: uint64
 >     numerator: uint16
 >     denominator: uint16
 >     destination: address
 > }
 */
export interface ReportRoyaltyParams {
    readonly $: 'ReportRoyaltyParams'
    queryId: uint64
    numerator: uint16
    denominator: uint16
    destination: c.Address
}

export const ReportRoyaltyParams = {
    PREFIX: 0xa8cb00ad,

    create(args: {
        queryId: uint64
        numerator: uint16
        denominator: uint16
        destination: c.Address
    }): ReportRoyaltyParams {
        return {
            $: 'ReportRoyaltyParams',
            ...args
        }
    },
    fromSlice(s: c.Slice): ReportRoyaltyParams {
        loadAndCheckPrefix32(s, 0xa8cb00ad, 'ReportRoyaltyParams');
        return {
            $: 'ReportRoyaltyParams',
            queryId: s.loadUintBig(64),
            numerator: s.loadUintBig(16),
            denominator: s.loadUintBig(16),
            destination: s.loadAddress(),
        }
    },
    store(self: ReportRoyaltyParams, b: c.Builder): void {
        b.storeUint(0xa8cb00ad, 32);
        b.storeUint(self.queryId, 64);
        b.storeUint(self.numerator, 16);
        b.storeUint(self.denominator, 16);
        b.storeAddress(self.destination);
    },
    toCell(self: ReportRoyaltyParams): c.Cell {
        return makeCellFrom<ReportRoyaltyParams>(self, ReportRoyaltyParams.store);
    }
}

/**
 > struct NftDeployParams {
 >     ownerAddress: address
 >     forwardAmount: coins
 >     content: SnakeString
 > }
 */
export interface NftDeployParams {
    readonly $: 'NftDeployParams'
    ownerAddress: c.Address
    forwardAmount: coins
    content: SnakeString
}

export const NftDeployParams = {
    create(args: {
        ownerAddress: c.Address
        forwardAmount: coins
        content: SnakeString
    }): NftDeployParams {
        return {
            $: 'NftDeployParams',
            ...args
        }
    },
    fromSlice(s: c.Slice): NftDeployParams {
        return {
            $: 'NftDeployParams',
            ownerAddress: s.loadAddress(),
            forwardAmount: s.loadCoins(),
            content: SnakeString.fromSlice(s),
        }
    },
    store(self: NftDeployParams, b: c.Builder): void {
        b.storeAddress(self.ownerAddress);
        b.storeCoins(self.forwardAmount);
        SnakeString.store(self.content, b);
    },
    toCell(self: NftDeployParams): c.Cell {
        return makeCellFrom<NftDeployParams>(self, NftDeployParams.store);
    }
}

/**
 > struct (0x00000001) DeployNft {
 >     queryId: uint64
 >     itemIndex: uint64
 >     attachTonAmount: coins
 >     initParams: Cell<NftDeployParams>
 > }
 */
export interface DeployNft {
    readonly $: 'DeployNft'
    queryId: uint64
    itemIndex: uint64
    attachTonAmount: coins
    initParams: CellRef<NftDeployParams>
}

export const DeployNft = {
    PREFIX: 0x00000001,

    create(args: {
        queryId: uint64
        itemIndex: uint64
        attachTonAmount: coins
        initParams: CellRef<NftDeployParams>
    }): DeployNft {
        return {
            $: 'DeployNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): DeployNft {
        loadAndCheckPrefix32(s, 0x00000001, 'DeployNft');
        return {
            $: 'DeployNft',
            queryId: s.loadUintBig(64),
            itemIndex: s.loadUintBig(64),
            attachTonAmount: s.loadCoins(),
            initParams: loadCellRef<NftDeployParams>(s, NftDeployParams.fromSlice),
        }
    },
    store(self: DeployNft, b: c.Builder): void {
        b.storeUint(0x00000001, 32);
        b.storeUint(self.queryId, 64);
        b.storeUint(self.itemIndex, 64);
        b.storeCoins(self.attachTonAmount);
        storeCellRef<NftDeployParams>(self.initParams, b, NftDeployParams.store);
    },
    toCell(self: DeployNft): c.Cell {
        return makeCellFrom<DeployNft>(self, DeployNft.store);
    }
}

/**
 > struct (0x00000002) BatchDeployNfts {
 >     queryId: uint64
 >     deployList: map<uint64, Cell<NftDeployParams>>
 > }
 */
export interface BatchDeployNfts {
    readonly $: 'BatchDeployNfts'
    queryId: uint64
    deployList: c.Dictionary<uint64, CellRef<NftDeployParams>>
}

export const BatchDeployNfts = {
    PREFIX: 0x00000002,

    create(args: {
        queryId: uint64
        deployList: c.Dictionary<uint64, CellRef<NftDeployParams>>
    }): BatchDeployNfts {
        return {
            $: 'BatchDeployNfts',
            ...args
        }
    },
    fromSlice(s: c.Slice): BatchDeployNfts {
        loadAndCheckPrefix32(s, 0x00000002, 'BatchDeployNfts');
        return {
            $: 'BatchDeployNfts',
            queryId: s.loadUintBig(64),
            deployList: c.Dictionary.load<uint64, CellRef<NftDeployParams>>(c.Dictionary.Keys.BigUint(64), createDictionaryValue<CellRef<NftDeployParams>>(
                (s) => loadCellRef<NftDeployParams>(s, NftDeployParams.fromSlice),
                (v,b) => storeCellRef<NftDeployParams>(v, b, NftDeployParams.store)
            ), s),
        }
    },
    store(self: BatchDeployNfts, b: c.Builder): void {
        b.storeUint(0x00000002, 32);
        b.storeUint(self.queryId, 64);
        b.storeDict<uint64, CellRef<NftDeployParams>>(self.deployList, c.Dictionary.Keys.BigUint(64), createDictionaryValue<CellRef<NftDeployParams>>(
            (s) => loadCellRef<NftDeployParams>(s, NftDeployParams.fromSlice),
            (v,b) => storeCellRef<NftDeployParams>(v, b, NftDeployParams.store)
        ));
    },
    toCell(self: BatchDeployNfts): c.Cell {
        return makeCellFrom<BatchDeployNfts>(self, BatchDeployNfts.store);
    }
}

/**
 > struct (0x00000003) ChangeCollectionAdmin {
 >     queryId: uint64
 >     newAdmin: address
 > }
 */
export interface ChangeCollectionAdmin {
    readonly $: 'ChangeCollectionAdmin'
    queryId: uint64
    newAdmin: c.Address
}

export const ChangeCollectionAdmin = {
    PREFIX: 0x00000003,

    create(args: {
        queryId: uint64
        newAdmin: c.Address
    }): ChangeCollectionAdmin {
        return {
            $: 'ChangeCollectionAdmin',
            ...args
        }
    },
    fromSlice(s: c.Slice): ChangeCollectionAdmin {
        loadAndCheckPrefix32(s, 0x00000003, 'ChangeCollectionAdmin');
        return {
            $: 'ChangeCollectionAdmin',
            queryId: s.loadUintBig(64),
            newAdmin: s.loadAddress(),
        }
    },
    store(self: ChangeCollectionAdmin, b: c.Builder): void {
        b.storeUint(0x00000003, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.newAdmin);
    },
    toCell(self: ChangeCollectionAdmin): c.Cell {
        return makeCellFrom<ChangeCollectionAdmin>(self, ChangeCollectionAdmin.store);
    }
}

/**
 > struct (0x00000004) SetCollectionMintPaused {
 >     queryId: uint64
 >     paused: bool
 > }
 */
export interface SetCollectionMintPaused {
    readonly $: 'SetCollectionMintPaused'
    queryId: uint64
    paused: boolean
}

export const SetCollectionMintPaused = {
    PREFIX: 0x00000004,

    create(args: {
        queryId: uint64
        paused: boolean
    }): SetCollectionMintPaused {
        return {
            $: 'SetCollectionMintPaused',
            ...args
        }
    },
    fromSlice(s: c.Slice): SetCollectionMintPaused {
        loadAndCheckPrefix32(s, 0x00000004, 'SetCollectionMintPaused');
        return {
            $: 'SetCollectionMintPaused',
            queryId: s.loadUintBig(64),
            paused: s.loadBoolean(),
        }
    },
    store(self: SetCollectionMintPaused, b: c.Builder): void {
        b.storeUint(0x00000004, 32);
        b.storeUint(self.queryId, 64);
        b.storeBit(self.paused);
    },
    toCell(self: SetCollectionMintPaused): c.Cell {
        return makeCellFrom<SetCollectionMintPaused>(self, SetCollectionMintPaused.store);
    }
}

/**
 > struct (0x3e7ef0bd) MintNft {
 >     queryId: uint64
 >     ownerAddress: address
 >     forwardAmount: coins
 >     content: SnakeString
 > }
 */
export interface MintNft {
    readonly $: 'MintNft'
    queryId: uint64
    ownerAddress: c.Address
    forwardAmount: coins
    content: SnakeString
}

export const MintNft = {
    PREFIX: 0x3e7ef0bd,

    create(args: {
        queryId: uint64
        ownerAddress: c.Address
        forwardAmount: coins
        content: SnakeString
    }): MintNft {
        return {
            $: 'MintNft',
            ...args
        }
    },
    fromSlice(s: c.Slice): MintNft {
        loadAndCheckPrefix32(s, 0x3e7ef0bd, 'MintNft');
        return {
            $: 'MintNft',
            queryId: s.loadUintBig(64),
            ownerAddress: s.loadAddress(),
            forwardAmount: s.loadCoins(),
            content: SnakeString.fromSlice(s),
        }
    },
    store(self: MintNft, b: c.Builder): void {
        b.storeUint(0x3e7ef0bd, 32);
        b.storeUint(self.queryId, 64);
        b.storeAddress(self.ownerAddress);
        b.storeCoins(self.forwardAmount);
        SnakeString.store(self.content, b);
    },
    toCell(self: MintNft): c.Cell {
        return makeCellFrom<MintNft>(self, MintNft.store);
    }
}

// ————————————————————————————————————————————
//    class TonJamCollection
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

export class TonJamCollection implements c.Contract {
    static CodeCell = c.Cell.fromBase64('te6ccgECFwEABB8AART/APSkE/S88sgLAQIBYgIDBNjQ+JGRMOAgxwCRMODXLCNJ6cqEjjTtRNDUMdQx10zQ0w/TD/pI0QPXCz/4ksjPhQj6UoIQqMsArc8Ljss/EssPyw/6UsmAQPsA4NcsIAAAAAzjAtcsIfP3hezjAtcsIAAAABTjAtcsIAAAABwEBQYHAgEgDg8C/u1E0PpI0z8g1DHU1NcKAPiSJscF8uFN8tFRBdM/MdM/+gDXTFMlu/LhkdD6SPoA1NEJ0NMP0w/6SNEhwgCYEoEnEFADqYSVbCGBAfTi+ChtbW0pyMs/FPpSEvpU9AD0AMkkyPpSE/pSyw9wzwtkyQPI+lIazBLMAfoCyciJzxYICQH+7UTQ+kjTPyDUMdTU1woA8tFR+JeCCvrwgL7y4ZPQ0w/TD/pI0SHCAJgSgScQUAOphJVsIYEB9OL4l4IK+vCAvJj4l4IImJaAoZL4l+IH0z8x+kj6ANdM+ChtbW0ryMs/FPpSEvpU9AD0AMkjyPpSFvpSFMsPcM8LZMkCyPpSEwoBpu1E0PpI0z8g1DHU1NcKAPiSJscF8uFN8tFR0NMP0w/6SNEhwgCYEoEnEFADqYSVbCGBAfTicAfTPzH0BSCAQPSGb6WQiuhfBjMByPpSyz/Oye1UCwCqjhvtRND6SPiSWMcF8uFNAdM/MfpIMMj6Us7J7VTg1ywgAAAAJI4p7UTQ+kjWP9TU10z4kiXHBfLhTQXTPzHXCgAEyPpSE87MzBLMygDJ7VTghA/y8AAFYgBAAGJThMjPhNDMzPkWzwv/WPoCgQCNzwtwE8wWzMzJcPsAUTG6m6QByPpSyz/Oye1U4F8DAGzMzAH6AsnIz4mIAVMjyM+E0MzM+RbPC/9QB/oCgQCNzwtwEszMFMzJcPsApAHI+lLLP87J7VQC/AmkIIEA+rvy4ZJUeZe78uGRAtTR0PpI+gDU0YIK+vCAIqD4KG1tbSnIyz8U+lIS+lT0APQAyVOkyPpSUrD6UirPCw9wzwtkyQbI+lIUzBXMUAP6AsnIz4mIAVNCyM+E0MzM+RbPC/9QA/oCgQCNzwtwzBLMzMlw+wBRF7rjAAwNAAYGpAYAEFGBgED0fG+lAgEgEBECASAVFgE7uLXTHtRNDXTNDUMdTRbwABb4wBb4zbPMjPhAbMyYEgIBIBMUAIggb4shb4ilII43pVMgb4HQINdkjiVvACHXZJcB1AHQWW+M5AFvjCBviKUgmlxvgcjOFMzJA6XkMG8Q3sjOEszJAeQwMQAntdr9qJoahjqGOumaGmH6Yf9JGjAAX7T0faiaGoY66Z8FDa2toLkZZ+J/Sl9KnoACXoAZIDkZ8JoZmZ8i2RnxQAgZf/nqEAAjuQW+1E0PpI0z/XTNDU1DHRWIAB25/f7UTQ+kgx0z8x1woAg=');

    static Errors = {
        'ErrorCode.OnlyAdmin': 333,
        'ErrorCode.MintPaused': 337,
        'ErrorCode.InvalidIndex': 401,
        'ErrorCode.InvalidBatchSize': 402,
        'ErrorCode.InsufficientMintFee': 403,
    }

    readonly address: c.Address
    readonly init: { code: c.Cell, data: c.Cell } | undefined

    protected constructor(address: c.Address, init?: { code: c.Cell, data: c.Cell }) {
        this.address = address;
        this.init = init;
    }

    static fromAddress(address: c.Address) {
        return new TonJamCollection(address);
    }

    static fromStorage(emptyStorage: {
        adminAddress: c.Address
        nextItemIndex: uint64
        content: CellRef<CollectionContent>
        nftItemCode: c.Cell
        royaltyParams: CellRef<RoyaltyParams>
        mintPaused: boolean
    }, deployedOptions?: DeployedAddrOptions) {
        const initialState = {
            code: deployedOptions?.overrideContractCode ?? TonJamCollection.CodeCell,
            data: TonJamCollectionStorage.toCell(TonJamCollectionStorage.create(emptyStorage)),
        };
        const address = calculateDeployedAddress(initialState.code, initialState.data, deployedOptions ?? {});
        return new TonJamCollection(address, initialState);
    }

    static createCellOfGetRoyaltyParams(body: {
        queryId: uint64
    }) {
        return GetRoyaltyParams.toCell(GetRoyaltyParams.create(body));
    }

    static createCellOfDeployNft(body: {
        queryId: uint64
        itemIndex: uint64
        attachTonAmount: coins
        initParams: CellRef<NftDeployParams>
    }) {
        return DeployNft.toCell(DeployNft.create(body));
    }

    static createCellOfMintNft(body: {
        queryId: uint64
        ownerAddress: c.Address
        forwardAmount: coins
        content: SnakeString
    }) {
        return MintNft.toCell(MintNft.create(body));
    }

    static createCellOfBatchDeployNfts(body: {
        queryId: uint64
        deployList: c.Dictionary<uint64, CellRef<NftDeployParams>>
    }) {
        return BatchDeployNfts.toCell(BatchDeployNfts.create(body));
    }

    static createCellOfChangeCollectionAdmin(body: {
        queryId: uint64
        newAdmin: c.Address
    }) {
        return ChangeCollectionAdmin.toCell(ChangeCollectionAdmin.create(body));
    }

    static createCellOfSetCollectionMintPaused(body: {
        queryId: uint64
        paused: boolean
    }) {
        return SetCollectionMintPaused.toCell(SetCollectionMintPaused.create(body));
    }

    async sendDeploy(provider: ContractProvider, via: Sender, msgValue: coins, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: c.Cell.EMPTY,
            ...extraOptions
        });
    }

    async sendGetRoyaltyParams(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: GetRoyaltyParams.toCell(GetRoyaltyParams.create(body)),
            ...extraOptions
        });
    }

    async sendDeployNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        itemIndex: uint64
        attachTonAmount: coins
        initParams: CellRef<NftDeployParams>
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: DeployNft.toCell(DeployNft.create(body)),
            ...extraOptions
        });
    }

    async sendMintNft(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        ownerAddress: c.Address
        forwardAmount: coins
        content: SnakeString
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: MintNft.toCell(MintNft.create(body)),
            ...extraOptions
        });
    }

    async sendBatchDeployNfts(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        deployList: c.Dictionary<uint64, CellRef<NftDeployParams>>
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: BatchDeployNfts.toCell(BatchDeployNfts.create(body)),
            ...extraOptions
        });
    }

    async sendChangeCollectionAdmin(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        newAdmin: c.Address
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: ChangeCollectionAdmin.toCell(ChangeCollectionAdmin.create(body)),
            ...extraOptions
        });
    }

    async sendSetCollectionMintPaused(provider: ContractProvider, via: Sender, msgValue: coins, body: {
        queryId: uint64
        paused: boolean
    }, extraOptions?: ExtraSendOptions) {
        return provider.internal(via, {
            value: msgValue,
            body: SetCollectionMintPaused.toCell(SetCollectionMintPaused.create(body)),
            ...extraOptions
        });
    }

    async getCollectionData(provider: ContractProvider): Promise<[
        uint64,
        c.Cell,
        c.Address,
    ]> {
        const r = StackReader.fromGetMethod(3, await provider.get('get_collection_data', []));
        return [
            r.readBigInt(),
            r.readCell(),
            r.readSlice().loadAddress(),
        ];
    }

    async getNftAddressByIndex(provider: ContractProvider, index: uint64): Promise<c.Address> {
        const r = StackReader.fromGetMethod(1, await provider.get('get_nft_address_by_index', [
            { type: 'int', value: index },
        ]));
        return r.readSlice().loadAddress();
    }

    async getRoyaltyParams(provider: ContractProvider): Promise<[
        uint16,
        uint16,
        c.Address,
    ]> {
        const r = StackReader.fromGetMethod(3, await provider.get('royalty_params', []));
        return [
            r.readBigInt(),
            r.readBigInt(),
            r.readSlice().loadAddress(),
        ];
    }

    async getIsMintPaused(provider: ContractProvider): Promise<boolean> {
        const r = StackReader.fromGetMethod(1, await provider.get('is_mint_paused', []));
        return r.readBoolean();
    }

    async getNftContent(provider: ContractProvider, _index: uint64, individualContent: c.Cell): Promise<c.Cell> {
        const r = StackReader.fromGetMethod(1, await provider.get('get_nft_content', [
            { type: 'int', value: _index },
            { type: 'cell', cell: individualContent },
        ]));
        return r.readCell();
    }
}
