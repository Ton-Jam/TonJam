const fs = require('fs');
const path = require('path');

const filesToUpdate = [
  'src/contexts/AudioContext.tsx',
  'src/contexts/NotificationContext.tsx',
  'src/lib/pdfExport.ts',
  'src/components/profile/UserProfileDashboard.tsx',
  'src/components/cards/wallet/WalletCards.tsx',
  'src/components/CardSmall.tsx',
  'src/components/SecureUserNFTDashboard.tsx',
  'src/lib/nftMinting.ts',
  'src/pages/Settings.tsx'
];

filesToUpdate.forEach(filePath => {
  const fullPath = path.join('/app/applet', filePath);
  if (!fs.existsSync(fullPath)) {
    console.log(`File not found: ${fullPath}`);
    return;
  }
  let content = fs.readFileSync(fullPath, 'utf8');

  // Replace price/balance/bid/fee suffixes and mentions of TON balance/amount
  content = content.replace(/\bTON Balance\b/g, 'GRAM Balance');
  content = content.replace(/\bTON amount\b/g, 'GRAM amount');
  content = content.replace(/\bTON balance\b/g, 'GRAM balance');
  
  // Replace template literals and strings ending with ' TON' or ' TON.' or ' TON)' or ' TON,'
  content = content.replace(/(\$\{[^}]+\})\s*TON\b/g, '$1 GRAM');
  content = content.replace(/(\d+(?:\.\d+)?)\s*TON\b/g, '$1 GRAM');
  
  // Replace specific error/success messages
  content = content.replace(/deposit TON/g, 'deposit GRAM');
  content = content.replace(/withdraw TON/g, 'withdraw GRAM');
  content = content.replace(/Revenue Alert Threshold \(TON\)/g, 'Revenue Alert Threshold (GRAM)');
  content = content.replace(/Revenue Signal Threshold in TON/g, 'Revenue Signal Threshold in GRAM');

  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`Updated ${filePath}`);
});
console.log('Finished updating TON currency references to GRAM.');
