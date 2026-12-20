import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[Production Preflight Failed] ${message}`);
  }
}

// 1. Dual-network config with TON Mainnet (-239) default
const tonConfigPath = path.join(root, 'src/lib/tonConfig.ts');
const tonConfig = fs.readFileSync(tonConfigPath, 'utf8');
assert(
  tonConfig.includes("return 'mainnet';") && tonConfig.includes("TON_MAINNET_CHAIN_ID = '-239'"),
  'tonConfig.ts must default to TON Mainnet (-239)'
);
assert(
  tonConfig.includes('verifyChainMatchesNetwork'),
  'verifyChainMatchesNetwork guard missing in tonConfig.ts'
);

// 2. Acton + Tolk 1.5 contracts & generated TypeScript wrappers
const actonTomlPath = path.join(root, 'Acton.toml');
assert(fs.existsSync(actonTomlPath), 'Acton.toml missing at project root');

const requiredContracts = [
  'contracts/tolk/TonJamCollection.tolk',
  'contracts/tolk/TonJamNFTItem.tolk',
  'contracts/tolk/TonJamMarketplace.tolk',
  'src/contracts/tolk/TonJamCollection.gen.ts',
  'src/contracts/tolk/TonJamNFTItem.gen.ts',
  'src/contracts/tolk/TonJamMarketplace.gen.ts',
];
for (const relPath of requiredContracts) {
  assert(fs.existsSync(path.join(root, relPath)), `Required contract artifact missing: ${relPath}`);
}

// 3. Firestore & Firebase config verification
const rulesPath = path.join(root, 'firestore.rules');
const rules = fs.readFileSync(rulesPath, 'utf8');
assert(
  rules.includes('allow read, write: if false;'),
  'Global default deny rule missing from firestore.rules'
);

const indexesPath = path.join(root, 'firestore.indexes.json');
const indexes = JSON.parse(fs.readFileSync(indexesPath, 'utf8'));
assert(
  Array.isArray(indexes.indexes) && indexes.indexes.length >= 10,
  'firestore.indexes.json missing expected composite indexes'
);

const firebaseConfigPath = path.join(root, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
assert(
  firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id',
  'firebase-applet-config.json still contains placeholder projectId'
);

console.log('[TonJam Production Preflight] Mainnet (-239) defaults, Tolk 1.5 contracts/wrappers, and Firebase guards verified.');
