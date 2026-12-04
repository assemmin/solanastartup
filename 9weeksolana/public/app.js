const state = {
  direction: 'SOL_TO_USDC',
  slippageBps: 50,
  connectedBrowserWallet: null,
  surfpoolWallet: null,
  solBalance: '0',
  usdcBalance: '0',
};

const els = {
  networkBadge: document.getElementById('network-badge'),
  connectWalletBtn: document.getElementById('connect-wallet-btn'),
  walletModeLabel: document.getElementById('wallet-mode-label'),
  walletAddress: document.getElementById('wallet-address'),
  solBalance: document.getElementById('sol-balance'),
  usdcBalance: document.getElementById('usdc-balance'),
  faucetUsdcBtn: document.getElementById('faucet-usdc-btn'),
  amountInput: document.getElementById('amount-input'),
  outputPreview: document.getElementById('output-preview'),
  inputTokenPill: document.getElementById('input-token-pill'),
  outputTokenPill: document.getElementById('output-token-pill'),
  inputBalanceHint: document.getElementById('input-balance-hint'),
  outputBalanceHint: document.getElementById('output-balance-hint'),
  flipBtn: document.getElementById('flip-btn'),
  minReceived: document.getElementById('min-received'),
  priceImpact: document.getElementById('price-impact'),
  routeChips: document.getElementById('route-chips'),
  refreshQuoteBtn: document.getElementById('refresh-quote-btn'),
  simulateBtn: document.getElementById('simulate-btn'),
  errorBanner: document.getElementById('error-banner'),
  simStatusPill: document.getElementById('sim-status-pill'),
  simCu: document.getElementById('sim-cu'),
  simSize: document.getElementById('sim-size'),
  simBlock: document.getElementById('sim-block'),
  simLogs: document.getElementById('sim-logs'),
};

function showError(message) {
  if (!message) {
    els.errorBanner.classList.add('hidden');
    els.errorBanner.textContent = '';
    return;
  }
  els.errorBanner.textContent = message;
  els.errorBanner.classList.remove('hidden');
}

function activeWalletAddress() {
  return state.connectedBrowserWallet || state.surfpoolWallet;
}

function syncTokenDirectionUI() {
  const isSolToUsdc = state.direction === 'SOL_TO_USDC';
  els.inputTokenPill.textContent = isSolToUsdc ? 'SOL' : 'USDC';
  els.inputTokenPill.className = `token-pill ${isSolToUsdc ? 'token-sol' : 'token-usdc'}`;

  els.outputTokenPill.textContent = isSolToUsdc ? 'USDC' : 'SOL';
  els.outputTokenPill.className = `token-pill ${isSolToUsdc ? 'token-usdc' : 'token-sol'}`;

  els.inputBalanceHint.textContent = `Баланс: ${isSolToUsdc ? state.solBalance : state.usdcBalance} ${isSolToUsdc ? 'SOL' : 'USDC'}`;
  els.outputBalanceHint.textContent = `Баланс: ${isSolToUsdc ? state.usdcBalance : state.solBalance} ${isSolToUsdc ? 'USDC' : 'SOL'}`;
}

async function loadWallet() {
  const query = state.connectedBrowserWallet
    ? `?address=${encodeURIComponent(state.connectedBrowserWallet)}`
    : '';
  const res = await fetch(`/api/wallet${query}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Не удалось загрузить кошелёк');

  state.surfpoolWallet = data.surfpoolWallet;
  state.solBalance = data.solBalance;
  state.usdcBalance = data.usdcBalance;

  els.networkBadge.textContent = 'Surfpool Mainnet Fork';
  els.networkBadge.className = 'badge badge-ok';
  els.walletAddress.textContent = data.wallet;
  els.solBalance.textContent = `${data.solBalance} SOL`;
  els.usdcBalance.textContent = `${data.usdcBalance} USDC`;
  els.walletModeLabel.textContent = state.connectedBrowserWallet
    ? 'Режим: подключённый браузерный кошелёк'
    : 'Режим: тестовый кошелёк Surfpool (предзагружен 10 SOL)';
  els.faucetUsdcBtn.disabled = !data.canFaucetUsdc;

  syncTokenDirectionUI();
}

async function loadQuote() {
  showError('');
  const amount = els.amountInput.value.trim();
  if (!amount || Number(amount) <= 0) {
    els.outputPreview.value = '—';
    return;
  }

  els.refreshQuoteBtn.disabled = true;
  els.outputPreview.value = '...';
  try {
    const params = new URLSearchParams({
      direction: state.direction,
      amount,
      slippageBps: String(state.slippageBps),
    });
    const res = await fetch(`/api/quote?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка получения котировки');

    els.outputPreview.value = data.expectedOut;
    els.minReceived.textContent = `${data.minReceived} ${data.outputSymbol}`;
    els.priceImpact.textContent = `${data.priceImpactPct}%`;

    els.routeChips.innerHTML = '';
    for (const step of data.routeSteps) {
      const chip = document.createElement('span');
      chip.className = 'route-hop';
      chip.textContent = `${step.label} (${step.percent}%)`;
      els.routeChips.appendChild(chip);
    }
  } catch (err) {
    els.outputPreview.value = '—';
    showError(err.message);
  } finally {
    els.refreshQuoteBtn.disabled = false;
  }
}

async function runSimulation() {
  showError('');
  const amount = els.amountInput.value.trim();
  if (!amount || Number(amount) <= 0) {
    showError('Укажите положительную сумму для симуляции.');
    return;
  }

  els.simulateBtn.disabled = true;
  els.simStatusPill.textContent = 'Симуляция...';
  els.simStatusPill.className = 'badge badge-loading';

  try {
    const res = await fetch('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        direction: state.direction,
        amount,
        slippageBps: state.slippageBps,
        userPublicKey: activeWalletAddress(),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка симуляции');

    els.simCu.textContent = data.unitsConsumed;
    els.simSize.textContent = `${data.txSizeChars} chars`;
    els.simBlock.textContent = String(data.lastValidBlockHeight);

    if (data.ok) {
      els.simStatusPill.textContent = 'SUCCESS';
      els.simStatusPill.className = 'badge badge-ok';
    } else {
      els.simStatusPill.textContent = 'ERROR';
      els.simStatusPill.className = 'badge badge-err';
    }

    const headerLines = [
      `Wallet: ${data.userPublicKey}`,
      `Route:  ${data.routeLabel}`,
      `Result: ${data.ok ? 'SUCCESS' : JSON.stringify(data.err)}`,
      '--- Program Logs ---',
    ];
    els.simLogs.textContent = [...headerLines, ...(data.logs || [])].join('\n');
  } catch (err) {
    els.simStatusPill.textContent = 'FAILED';
    els.simStatusPill.className = 'badge badge-err';
    showError(err.message);
  } finally {
    els.simulateBtn.disabled = false;
  }
}

async function handleFaucetUsdc() {
  showError('');
  els.faucetUsdcBtn.disabled = true;
  try {
    const res = await fetch('/api/faucet-usdc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: activeWalletAddress(),
        usdcAmount: 100,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка начисления USDC');
    await loadWallet();
  } catch (err) {
    showError(err.message);
  } finally {
    els.faucetUsdcBtn.disabled = false;
  }
}

async function handleConnectBrowserWallet() {
  showError('');
  if (state.connectedBrowserWallet) {
    state.connectedBrowserWallet = null;
    els.connectWalletBtn.textContent = 'Подключить Phantom / Wallet';
    await loadWallet();
    return;
  }

  const provider = window.phantom?.solana || window.solflare || window.solana;
  if (!provider?.connect) {
    showError(
      'Браузерный кошелёк (Phantom / Solflare) не найден. Используется встроенный кошелёк Surfpool.',
    );
    return;
  }

  try {
    const resp = await provider.connect();
    const pubkey = resp?.publicKey?.toString?.() || provider.publicKey?.toString?.();
    if (!pubkey) throw new Error('Кошелёк не вернул публичный ключ');
    state.connectedBrowserWallet = pubkey;
    els.connectWalletBtn.textContent = `Отключить (${pubkey.slice(0, 4)}...${pubkey.slice(-4)})`;
    await loadWallet();
  } catch (err) {
    showError(err.message || 'Не удалось подключить кошелёк');
  }
}

document.querySelectorAll('.chip[data-bps]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.chip[data-bps]').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    state.slippageBps = Number(btn.dataset.bps);
    loadQuote();
  });
});

els.flipBtn.addEventListener('click', () => {
  state.direction = state.direction === 'SOL_TO_USDC' ? 'USDC_TO_SOL' : 'SOL_TO_USDC';
  els.amountInput.value = state.direction === 'SOL_TO_USDC' ? '0.1' : '10';
  syncTokenDirectionUI();
  loadQuote();
});

els.refreshQuoteBtn.addEventListener('click', loadQuote);
els.simulateBtn.addEventListener('click', runSimulation);
els.faucetUsdcBtn.addEventListener('click', handleFaucetUsdc);
els.connectWalletBtn.addEventListener('click', handleConnectBrowserWallet);

let debounceTimer = null;
els.amountInput.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(loadQuote, 350);
});

(async function init() {
  try {
    await loadWallet();
    await loadQuote();
  } catch (err) {
    els.networkBadge.textContent = 'Ошибка подключения';
    els.networkBadge.className = 'badge badge-err';
    showError(err.message);
  }
})();
