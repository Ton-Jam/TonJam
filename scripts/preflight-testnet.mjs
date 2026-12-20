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
  tonConfig.includes("TON_TESTNET_CHAIN_ID = '-3'") && tonConfig.includes("return 'testnet';"),
  'tonConfig.ts must support TON Testnet (-3) mode'
);
assert(
  tonConfig.includes('verifyChainMatchesNetwork'),
  'verifyChainMatchesNetwork guard missing in tonConfig.ts'
);

assert(
  fs.existsSync(path.join(root, 'src/contracts/tolk/TonJamCollection.gen.ts')),
  'Generated Tolk TypeScript wrapper TonJamCollection.gen.ts missing'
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

console.log('[TonJam Preflight] All TON Testnet (-3), Tolk wrapper, and Firebase staging guards verified.');
