// Tab navigation
const navBtns = document.querySelectorAll('.nav-btn');
const panels = document.querySelectorAll('.tab-panel');

function switchTab(tabId) {
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  panels.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
}

navBtns.forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Simulator State
let rwaBalance = 425000;
let bufferBalance = 75000;
let yieldEarned = 1470;
let txCounter = 90;

const fmt = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function renderBalances() {
  const total = rwaBalance + bufferBalance;
  document.getElementById('totalBalance').textContent = fmt(total);
  document.getElementById('rwaBalance').textContent = fmt(rwaBalance);
  document.getElementById('bufferBalance').textContent = fmt(bufferBalance);
  document.getElementById('yieldEarned').textContent = '+' + fmt(yieldEarned);
}

// Simulate +1 month yield
document.getElementById('btnSimulateDay').addEventListener('click', () => {
  const monthlyYield = rwaBalance * (0.0415 / 12);
  rwaBalance += monthlyYield;
  yieldEarned += monthlyYield;
  renderBalances();

  const log = document.getElementById('execLog');
  log.innerHTML = `<div class="log-line"><span class="log-ok">[YIELD]</span> Начислен месячный доход по krTBILL (4.15% APY): +${fmt(monthlyYield)}</div>`;
});

// Fee preview
const amountInput = document.getElementById('amountInput');
const corridorSelect = document.getElementById('corridorSelect');
const feePreview = document.getElementById('feePreview');

function getFeeRate() {
  const txt = corridorSelect.value;
  if (txt.includes('0.10%')) return 0.001;
  if (txt.includes('0.30%')) return 0.003;
  if (txt.includes('0.35%')) return 0.0035;
  return 0.0045;
}

function updateFeePreview() {
  const amt = parseFloat(amountInput.value) || 0;
  const rate = getFeeRate();
  const fee = amt * rate;
  const swiftCost = amt * 0.03; // ~3% avg bank SWIFT + FX
  const saved = Math.max(0, swiftCost - fee);
  feePreview.innerHTML = `Комиссия протокола + FX: <strong>${fmt(fee)}</strong> · Экономия vs SWIFT: <strong>~${fmt(saved)}</strong>`;
}

amountInput.addEventListener('input', updateFeePreview);
corridorSelect.addEventListener('change', updateFeePreview);

// Execute Invoice Payment Simulation
document.getElementById('invoiceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const recipient = document.getElementById('recipientInput').value.trim();
  const amt = parseFloat(amountInput.value) || 0;
  const rate = getFeeRate();
  const totalDeduction = amt + amt * rate;

  if (totalDeduction > rwaBalance + bufferBalance) {
    alert('Недостаточно средств на балансе казначейства.');
    return;
  }

  const btn = document.getElementById('btnPayInvoice');
  btn.disabled = true;
  btn.textContent = 'Исполнение транзакции...';

  const log = document.getElementById('execLog');
  log.innerHTML = '';

  const steps = [
    ['[1/5 KYT]', `Sumsub KYB + Chainalysis KYT: ${recipient} — статус CLEAN, Travel Rule передан.`],
    ['[2/5 SAFE]', `ERC-4337 UserOp подписана (CFO Passkey + Multisig). Газ оплачен в USDC через Paymaster.`],
    ['[3/5 VAULT]', `TreasuryVault.redeem(): вывод ${fmt(totalDeduction)} (T+0 из USDC буфера + авто-ребаланс RWA).`],
    ['[4/5 ROUTER]', `CrossBorderRouter: FX-конвертация по маршруту "${corridorSelect.value.split('·')[0].trim()}".`],
    ['[5/5 SETTLED]', `Платеж исполнен за 8.4 сек! Сформирован PDF-инвойс и запись для бухгалтерии.`]
  ];

  for (const [tag, msg] of steps) {
    const div = document.createElement('div');
    div.className = 'log-line';
    div.innerHTML = `<span class="${tag.includes('5/5') ? 'log-ok' : 'log-info'}">${tag}</span> <span>${msg}</span>`;
    log.appendChild(div);
    await new Promise(r => setTimeout(r, 380));
  }

  // Deduct from buffer first, then RWA, and rebalance 15% buffer
  let remaining = totalDeduction;
  if (bufferBalance >= remaining) {
    bufferBalance -= remaining;
  } else {
    remaining -= bufferBalance;
    bufferBalance = 0;
    rwaBalance -= remaining;
  }
  const newTotal = rwaBalance + bufferBalance;
  bufferBalance = newTotal * 0.15;
  rwaBalance = newTotal * 0.85;
  renderBalances();

  // Add to history
  txCounter += 1;
  const fakeHash = '0x' + Math.random().toString(16).slice(2, 6) + '...' + Math.random().toString(16).slice(2, 6);
  const item = document.createElement('div');
  item.className = 'tx-item';
  item.innerHTML = `
    <div>
      <div class="tx-title">${recipient} · INV-2026-0${txCounter}</div>
      <div class="tx-meta">${corridorSelect.value.split('·')[0].trim()} · KYT Passed · Hash: ${fakeHash}</div>
    </div>
    <div class="tx-right">
      <div class="tx-amt">-${fmt(totalDeduction)}</div>
      <div class="tx-status">Settled (8.4s)</div>
    </div>
  `;
  const history = document.getElementById('txHistory');
  history.prepend(item);

  btn.disabled = false;
  btn.textContent = 'Подписать (Safe Multisig) и оплатить инвойс';
});

// Smart contract code switcher
const codeSnippets = {
  vault: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";

interface IComplianceRegistry {
    function isVerified(address account) external view returns (bool);
}

/// @title KassaRail RWA Treasury Vault (ERC-4626 + KYB Allowlist)
contract TreasuryVault is ERC4626 {
    IComplianceRegistry public immutable registry;
    uint256 public constant BUFFER_BPS = 1500; // 15% T+0 USDC Liquidity Buffer

    error NotKYBVerified(address user);

    constructor(
        IERC20 _usdc,
        IComplianceRegistry _registry
    ) ERC4626(_usdc) ERC20("KassaRail T-Bill Share", "krTBILL") {
        registry = _registry;
    }

    modifier onlyVerified(address account) {
        if (!registry.isVerified(account)) revert NotKYBVerified(account);
        _;
    }

    function deposit(uint256 assets, address receiver)
        public override onlyVerified(msg.sender) onlyVerified(receiver)
        returns (uint256)
    {
        return super.deposit(assets, receiver);
    }

    function redeem(uint256 shares, address receiver, address owner)
        public override onlyVerified(receiver)
        returns (uint256)
    {
        // Мгновенный вывод T+0 из ончейн-буфера USDC
        return super.redeem(shares, receiver, owner);
    }
}`,
  router: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITreasuryVault {
    function withdraw(uint256 assets, address receiver, address owner) external returns (uint256);
}

/// @title KassaRail Cross-Border Payment Router
contract CrossBorderRouter {
    ITreasuryVault public immutable vault;
    address public treasuryFeeCollector;
    uint256 public feeBps = 30; // 0.30%

    event InvoiceSettled(
        address indexed payer,
        address indexed offRamp,
        bytes32 indexed invoiceHash,
        uint256 netAmount,
        uint256 fee
    );

    constructor(ITreasuryVault _vault, address _collector) {
        vault = _vault;
        treasuryFeeCollector = _collector;
    }

    function executeInvoicePayment(
        bytes32 invoiceHash,
        uint256 amount,
        address offRampPartner
    ) external {
        uint256 fee = (amount * feeBps) / 10_000;
        // Атомарно забираем USDC из RWA Vault и отправляем Off-Ramp партнеру
        vault.withdraw(amount, offRampPartner, msg.sender);
        vault.withdraw(fee, treasuryFeeCollector, msg.sender);

        emit InvoiceSettled(msg.sender, offRampPartner, invoiceHash, amount, fee);
    }
}`
};

document.querySelectorAll('.code-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.code-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('codeDisplay').textContent = codeSnippets[tab.dataset.code];
  });
});

// Unit Economics Calculator
const volSlider = document.getElementById('volSlider');
const idleSlider = document.getElementById('idleSlider');
const bankFeeSlider = document.getElementById('bankFeeSlider');

function updateEconomics() {
  const vol = parseFloat(volSlider.value);
  const idle = parseFloat(idleSlider.value);
  const bankPct = parseFloat(bankFeeSlider.value) / 100;

  document.getElementById('volVal').textContent = '$' + vol.toLocaleString('en-US');
  document.getElementById('idleVal').textContent = '$' + idle.toLocaleString('en-US');
  document.getElementById('bankFeeVal').textContent = (bankPct * 100).toFixed(1) + '%';

  const annualVol = vol * 12;
  const kassaFeePct = 0.004; // 0.40% avg
  const savings = annualVol * (bankPct - kassaFeePct);
  const clientYield = idle * 0.0415; // 4.15% net APY
  const platformRev = annualVol * kassaFeePct + idle * 0.0035;

  document.getElementById('clientSavings').textContent = '+$' + Math.round(savings).toLocaleString('en-US') + ' / год';
  document.getElementById('clientYield').textContent = '+$' + Math.round(clientYield).toLocaleString('en-US') + ' / год';
  document.getElementById('platformRev').textContent = '$' + Math.round(platformRev).toLocaleString('en-US') + ' / год';
  document.getElementById('arr50').textContent = '$' + Math.round(platformRev * 50).toLocaleString('en-US');
}

[volSlider, idleSlider, bankFeeSlider].forEach(el => el.addEventListener('input', updateEconomics));
updateEconomics();
updateFeePreview();
