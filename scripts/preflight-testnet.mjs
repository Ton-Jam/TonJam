import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[Preflight Failed] ${message}`);
  }
}

const tonConfigPath = path.join(root, 'src/lib/tonConfig.ts');
const tonConfig = fs.readFileSync(tonConfigPath, 'utf8');
assert(
  tonConfig.includes("export const TON_NETWORK_MODE: TonNetwork = 'testnet'"),
  'TON_NETWORK_MODE must stay locked to testnet during beta'
);
assert(
  tonConfig.includes('rejectMainnetChain'),
  'rejectMainnetChain guard missing in tonConfig.ts'
);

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

console.log('[TonJam Preflight] All TON Testnet (-3) and Firebase staging guards verified.');
