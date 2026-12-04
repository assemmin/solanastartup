const state = {
  dashboard: null,
  presets: [],
  clusters: [],
  activeTab: 'overview',
};

const el = {
  form: document.getElementById('query-form'),
  addressInput: document.getElementById('address-input'),
  clusterSelect: document.getElementById('cluster-select'),
  limitSelect: document.getElementById('limit-select'),
  customRpcRow: document.getElementById('custom-rpc-row'),
  customRpcInput: document.getElementById('custom-rpc-input'),
  presetsContainer: document.getElementById('presets-container'),
  loadBtn: document.getElementById('load-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  connectWalletBtn: document.getElementById('connect-wallet-btn'),
  networkStatusPill: document.getElementById('network-status-pill'),
  networkStatusText: document.getElementById('network-status-text'),
  warningsBox: document.getElementById('warnings-box'),
  errorBox: document.getElementById('error-box'),

  pulseCluster: document.getElementById('pulse-cluster'),
  pulseSlot: document.getElementById('pulse-slot'),
  pulseEpoch: document.getElementById('pulse-epoch'),
  pulseEpochBar: document.getElementById('pulse-epoch-bar'),
  pulseTps: document.getElementById('pulse-tps'),
  pulseVersion: document.getElementById('pulse-version'),
  pulseLatency: document.getElementById('pulse-latency'),

  kpiAccountType: document.getElementById('kpi-account-type'),
  kpiSol: document.getElementById('kpi-sol'),
  kpiLamports: document.getElementById('kpi-lamports'),
  kpiOwner: document.getElementById('kpi-owner'),
  kpiTokensNonzero: document.getElementById('kpi-tokens-nonzero'),
  kpiTokensTotal: document.getElementById('kpi-tokens-total'),
  kpiTokensSplit: document.getElementById('kpi-tokens-split'),
  kpiTxSuccessRate: document.getElementById('kpi-tx-success-rate'),
  kpiTxCount: document.getElementById('kpi-tx-count'),
  kpiTxFees: document.getElementById('kpi-tx-fees'),
  kpiTxVersions: document.getElementById('kpi-tx-versions'),
  kpiProgUnique: document.getElementById('kpi-prog-unique'),
  kpiProgCalls: document.getElementById('kpi-prog-calls'),
  kpiProgTop: document.getElementById('kpi-prog-top'),

  overviewProgramsChart: document.getElementById('overview-programs-chart'),
  overviewCuChart: document.getElementById('overview-cu-chart'),
  overviewTokensList: document.getElementById('overview-tokens-list'),
  overviewTxList: document.getElementById('overview-tx-list'),

  tokenSearch: document.getElementById('token-search'),
  tokenStandardFilter: document.getElementById('token-standard-filter'),
  tokenHideZero: document.getElementById('token-hide-zero'),
  tokensTbody: document.getElementById('tokens-tbody'),

  txStatusFilter: document.getElementById('tx-status-filter'),
  txVersionFilter: document.getElementById('tx-version-filter'),
  txTbody: document.getElementById('tx-tbody'),

  progCategoryFilter: document.getElementById('prog-category-filter'),
  programsTbody: document.getElementById('programs-tbody'),

  rpcTelemetryTbody: document.getElementById('rpc-telemetry-tbody'),
  rpcMethodSelect: document.getElementById('rpc-method-select'),
  runRpcBtn: document.getElementById('run-rpc-btn'),
  copyCurlBtn: document.getElementById('copy-curl-btn'),
  rpcCurlPreview: document.getElementById('rpc-curl-preview'),
  rpcResultOutput: document.getElementById('rpc-result-output'),

  txModal: document.getElementById('tx-modal'),
  txModalBackdrop: document.getElementById('tx-modal-backdrop'),
  txModalClose: document.getElementById('tx-modal-close'),
  txModalSig: document.getElementById('tx-modal-sig'),
  txModalBody: document.getElementById('tx-modal-body'),
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTxVersion(ver) {
  return ver === 'legacy' ? 'legacy' : `v${ver}`;
}

function shortAddr(str, head = 4, tail = 4) {
  if (!str || str.length <= head + tail + 3) return str || '—';
  return `${str.slice(0, head)}...${str.slice(-tail)}`;
}

function formatNum(num) {
  if (num == null || Number.isNaN(Number(num))) return '—';
  return new Intl.NumberFormat('ru-RU').format(Number(num));
}

function formatRelativeTime(unixSec) {
  if (!unixSec) return '—';
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - Number(unixSec));
  if (diffSec < 60) return `${diffSec} сек назад`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} мин назад`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} ч назад`;
  return new Date(unixSec * 1000).toLocaleString('ru-RU');
}

function explorerUrl(kind, value, cluster) {
  if (!cluster || cluster === 'demo') return null;
  const suffix =
    cluster === 'mainnet-beta'
      ? ''
      : cluster === 'localnet'
        ? '?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899'
        : `?cluster=${encodeURIComponent(cluster)}`;
  return `https://explorer.solana.com/${kind}/${encodeURIComponent(value)}${suffix}`;
}

function setLoading(isLoading) {
  el.loadBtn.disabled = isLoading;
  el.refreshBtn.disabled = isLoading;
  el.loadBtn.textContent = isLoading ? 'Загрузка RPC...' : 'Запросить RPC';
  if (isLoading) {
    el.networkStatusPill.className = 'status-pill status-loading';
    el.networkStatusText.textContent = 'Запрос данных...';
  }
}

function showError(message) {
  if (!message) {
    el.errorBox.classList.add('hidden');
    el.errorBox.textContent = '';
    return;
  }
  el.errorBox.textContent = message;
  el.errorBox.classList.remove('hidden');
}

function showWarnings(warnings) {
  if (!warnings || warnings.length === 0) {
    el.warningsBox.classList.add('hidden');
    el.warningsBox.innerHTML = '';
    return;
  }
  el.warningsBox.innerHTML = warnings.map((w) => `<div>• ${escapeHtml(w)}</div>`).join('');
  el.warningsBox.classList.remove('hidden');
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });
}

function renderPresets() {
  el.presetsContainer.innerHTML = '';
  const currentAddr = el.addressInput.value.trim();
  const currentCluster = el.clusterSelect.value;

  for (const preset of state.presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-chip';
    if (preset.address === currentAddr && preset.cluster === currentCluster) {
      btn.classList.add('active');
    }
    btn.textContent = preset.label;
    btn.title = preset.hint;
    btn.addEventListener('click', () => {
      el.addressInput.value = preset.address;
      el.clusterSelect.value = preset.cluster;
      el.customRpcRow.classList.toggle('hidden', preset.cluster !== 'custom');
      loadDashboard();
    });
    el.presetsContainer.appendChild(btn);
  }
}

function renderDashboard(data) {
  state.dashboard = data;
  renderPresets();
  showWarnings(data.warnings);

  const { network, account, tokens, txStats, programActivity } = data;

  // Status pill
  if (network.isDemo) {
    el.networkStatusPill.className = 'status-pill status-demo';
    el.networkStatusText.textContent = 'Demo Snapshot (Offline)';
  } else if (network.healthy) {
    el.networkStatusPill.className = 'status-pill status-ok';
    el.networkStatusText.textContent = `${network.clusterLabel} · Online`;
  } else {
    el.networkStatusPill.className = 'status-pill status-error';
    el.networkStatusText.textContent = `${network.clusterLabel} · Offline`;
  }

  // Pulse strip
  el.pulseCluster.textContent = network.clusterLabel;
  el.pulseSlot.textContent = network.slot != null ? `#${formatNum(network.slot)}` : '—';
  el.pulseEpoch.textContent =
    network.epoch != null
      ? `${network.epoch} (${network.epochProgressPct != null ? `${network.epochProgressPct}%` : '—'})`
      : '—';
  el.pulseEpochBar.style.width = `${Math.min(100, Math.max(0, network.epochProgressPct ?? 0))}%`;
  el.pulseTps.textContent = network.tps != null ? `${formatNum(network.tps)} tx/s` : '—';
  el.pulseVersion.textContent = network.solanaCoreVersion ? `v${network.solanaCoreVersion}` : '—';
  el.pulseLatency.textContent = `${network.latencyMs} ms`;

  // KPI 1: SOL Balance
  el.kpiAccountType.textContent = account.accountType;
  el.kpiSol.textContent = `${account.solFormatted} SOL`;
  el.kpiLamports.textContent = `${formatNum(account.lamports)} lamports`;
  el.kpiOwner.textContent = account.ownerProgramName
    ? `Owner: ${account.ownerProgramName} · ${formatNum(account.dataSizeBytes)} B`
    : 'Аккаунт ещё не инициализирован on-chain';

  // KPI 2: Tokens
  el.kpiTokensNonzero.textContent = `${tokens.nonZeroAccounts} активных`;
  el.kpiTokensTotal.textContent = `Всего аккаунтов: ${tokens.totalAccounts}`;
  el.kpiTokensSplit.textContent = `SPL Token: ${tokens.splCount} · Token-2022: ${tokens.token2022Count}`;

  // KPI 3: Transactions
  el.kpiTxSuccessRate.textContent = `${txStats.successRatePct}% успех`;
  el.kpiTxSuccessRate.className =
    txStats.successRatePct >= 90 ? 'tag tag-green' : 'tag tag-amber';
  el.kpiTxCount.textContent = `${txStats.totalFetched} tx`;
  el.kpiTxFees.textContent = `Комиссии: ${txStats.totalFeesSol} SOL · Ср. ${formatNum(txStats.avgComputeUnits)} CU`;
  el.kpiTxVersions.textContent = `v1: ${txStats.versionBreakdown.v1} · v0: ${txStats.versionBreakdown.v0} · legacy: ${txStats.versionBreakdown.legacy}`;

  // KPI 4: Program Activity
  el.kpiProgUnique.textContent = `${programActivity.uniquePrograms} программ`;
  el.kpiProgCalls.textContent = `${programActivity.totalInstructions} инструкций (${programActivity.totalTopLevel} top + ${programActivity.totalCpi} CPI)`;
  const topProg = programActivity.programs[0];
  el.kpiProgTop.textContent = topProg
    ? `Топ: ${topProg.name} (${topProg.totalCalls} вызов., ${topProg.sharePct}%)`
    : 'Нет вызовов программ';

  renderOverviewCharts();
  renderTokensTable();
  renderTransactionsTable();
  renderProgramsTable();
  renderTelemetryTable();
  updateCurlPreview();
}

function renderOverviewCharts() {
  const data = state.dashboard;
  if (!data) return;

  // Program bar chart
  const topPrograms = data.programActivity.programs.slice(0, 6);
  if (topPrograms.length === 0) {
    el.overviewProgramsChart.innerHTML = '<p class="muted">Нет вызовов программ в загруженных транзакциях.</p>';
  } else {
    el.overviewProgramsChart.innerHTML = topPrograms
      .map((p) => {
        const width = Math.max(4, p.sharePct);
        return `
          <div class="bar-row">
            <div class="bar-row-head">
              <span><strong>${escapeHtml(p.name)}</strong> <span class="muted small">(${escapeHtml(p.category)})</span></span>
              <span class="mono small">${p.totalCalls} вызов. · ${p.sharePct}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width: ${width}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Compute Units SVG chart
  const txs = [...data.transactions].slice(0, 12).reverse();
  if (txs.length === 0) {
    el.overviewCuChart.innerHTML = '<p class="muted">Нет транзакций для графика Compute Units.</p>';
  } else {
    const width = 540;
    const height = 175;
    const padBottom = 26;
    const chartH = height - padBottom - 16;
    const maxCu = Math.max(10_000, ...txs.map((t) => t.computeUnitsConsumed ?? 0));
    const barGap = 8;
    const barW = Math.max(14, Math.floor((width - 24 - barGap * (txs.length - 1)) / txs.length));

    const bars = txs
      .map((tx, idx) => {
        const cu = tx.computeUnitsConsumed ?? 0;
        const h = Math.max(4, Math.round((cu / maxCu) * chartH));
        const x = 12 + idx * (barW + barGap);
        const y = 14 + (chartH - h);
        const fill =
          tx.status === 'failed'
            ? '#f43f5e'
            : tx.version === '1'
              ? '#14f195'
              : tx.version === '0'
                ? '#00d2ff'
                : '#9945ff';
        const label = formatTxVersion(tx.version);
        return `
          <g>
            <title>${escapeHtml(shortAddr(tx.signature, 6, 4))} | ${escapeHtml(label)} | ${formatNum(cu)} CU | Fee: ${escapeHtml(tx.feeSol)} SOL</title>
            <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="4" fill="${fill}" opacity="0.88" />
            <text x="${x + barW / 2}" y="${height - 8}" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">${escapeHtml(label)}</text>
          </g>
        `;
      })
      .join('');

    el.overviewCuChart.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Compute Units по транзакциям">
        <line x1="8" y1="${14 + chartH}" x2="${width - 8}" y2="${14 + chartH}" stroke="rgba(148,163,184,0.22)" />
        ${bars}
      </svg>
    `;
  }

  // Top tokens compact list
  const topTokens = data.tokens.holdings.filter((t) => t.uiAmount > 0).slice(0, 5);
  if (topTokens.length === 0) {
    el.overviewTokensList.innerHTML = '<p class="muted">Нет ненулевых токен-балансов у этого адреса.</p>';
  } else {
    el.overviewTokensList.innerHTML = topTokens
      .map((t) => {
        const badgeClass = t.programVariant === 'Token-2022' ? 'tag-purple' : 'tag-green';
        return `
          <div class="compact-item">
            <div>
              <strong>${escapeHtml(t.symbol)}</strong>
              <span class="muted small"> · ${escapeHtml(t.name)}</span>
              <div class="ext-chips" style="margin-top:4px;">
                <span class="tag ${badgeClass}">${escapeHtml(t.programVariant)}</span>
                ${t.extensions.map((ext) => `<span class="tag tag-cyan">${escapeHtml(ext)}</span>`).join('')}
              </div>
            </div>
            <div class="num">
              <strong>${escapeHtml(t.uiAmountString)}</strong>
              <div class="muted small mono">${escapeHtml(shortAddr(t.mint))}</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Recent transactions compact list
  const recentTxs = data.transactions.slice(0, 5);
  if (recentTxs.length === 0) {
    el.overviewTxList.innerHTML = '<p class="muted">Транзакции для этого адреса не найдены.</p>';
  } else {
    el.overviewTxList.innerHTML = recentTxs
      .map((tx) => {
        const statusTag =
          tx.status === 'success'
            ? '<span class="tag tag-green">Success</span>'
            : '<span class="tag tag-red">Failed</span>';
        const deltaClass = tx.solDeltaFormatted.startsWith('-') ? 'negative' : 'positive';
        return `
          <div class="compact-item clickable" data-open-sig="${escapeHtml(tx.signature)}">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="mono">${escapeHtml(shortAddr(tx.signature, 6, 5))}</span>
                <span class="tag tag-cyan">${escapeHtml(formatTxVersion(tx.version))}</span>
                ${statusTag}
              </div>
              <div class="muted small" style="margin-top:3px;">${escapeHtml(tx.programNames.slice(0, 3).join(' · ') || '—')}</div>
            </div>
            <div class="num">
              <strong class="${deltaClass}">${escapeHtml(tx.solDeltaFormatted)} SOL</strong>
              <div class="muted small">${escapeHtml(formatRelativeTime(tx.blockTime))}</div>
            </div>
          </div>
        `;
      })
      .join('');

    el.overviewTxList.querySelectorAll('[data-open-sig]').forEach((node) => {
      node.addEventListener('click', () => openTransactionModal(node.dataset.openSig));
    });
  }
}

function renderTokensTable() {
  const data = state.dashboard;
  if (!data) return;

  const query = el.tokenSearch.value.trim().toLowerCase();
  const standard = el.tokenStandardFilter.value;
  const hideZero = el.tokenHideZero.checked;

  const filtered = data.tokens.holdings.filter((t) => {
    if (hideZero && t.uiAmount <= 0) return false;
    if (standard !== 'all' && t.programVariant !== standard) return false;
    if (query) {
      const hay = `${t.symbol} ${t.name} ${t.mint} ${t.tokenAccount}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    el.tokensTbody.innerHTML = '<tr><td colspan="7" class="muted">Нет токен-аккаунтов по выбранным фильтрам.</td></tr>';
    return;
  }

  el.tokensTbody.innerHTML = filtered
    .map((t) => {
      const badgeClass = t.programVariant === 'Token-2022' ? 'tag-purple' : 'tag-green';
      const mintUrl = explorerUrl('address', t.mint, data.network.cluster);
      const mintLink = mintUrl
        ? `<a href="${mintUrl}" target="_blank" rel="noreferrer">${escapeHtml(shortAddr(t.mint, 5, 5))}</a>`
        : escapeHtml(shortAddr(t.mint, 5, 5));

      const extBadges = t.extensions.length
        ? t.extensions.map((ext) => `<span class="tag tag-cyan">${escapeHtml(ext)}</span>`).join('')
        : `<span class="tag">${escapeHtml(t.state)}</span>`;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(t.symbol)}</strong>
            <div class="muted small">${escapeHtml(t.name)}</div>
          </td>
          <td><span class="tag ${badgeClass}">${escapeHtml(t.programVariant)}</span></td>
          <td class="num"><strong>${escapeHtml(t.uiAmountString)}</strong></td>
          <td class="num muted">${escapeHtml(t.amountRaw)}</td>
          <td class="num">${t.decimals}</td>
          <td><div class="ext-chips">${extBadges}</div></td>
          <td class="mono small">
            <div>Mint: ${mintLink}</div>
            <div class="muted">Acct: ${escapeHtml(shortAddr(t.tokenAccount, 4, 4))}</div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderTransactionsTable() {
  const data = state.dashboard;
  if (!data) return;

  const statusFilter = el.txStatusFilter.value;
  const versionFilter = el.txVersionFilter.value;

  const filtered = data.transactions.filter((tx) => {
    if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
    if (versionFilter !== 'all' && tx.version !== versionFilter) return false;
    return true;
  });

  if (filtered.length === 0) {
    el.txTbody.innerHTML = '<tr><td colspan="9" class="muted">Транзакции не найдены.</td></tr>';
    return;
  }

  el.txTbody.innerHTML = filtered
    .map((tx) => {
      const vClass = tx.version === '1' ? 'tag-green' : tx.version === '0' ? 'tag-cyan' : 'tag-purple';
      const sClass = tx.status === 'success' ? 'tag-green' : 'tag-red';
      const deltaClass = tx.solDeltaFormatted.startsWith('-')
        ? 'negative'
        : tx.solDeltaFormatted.startsWith('+')
          ? 'positive'
          : '';
      const tokenDeltasHtml = tx.tokenDeltas.length
        ? tx.tokenDeltas
            .map((td) => {
              const cls = td.deltaUi < 0 ? 'negative' : 'positive';
              return `<div class="mono small ${cls}">${escapeHtml(td.deltaFormatted)}</div>`;
            })
            .join('')
        : '<span class="muted small">—</span>';

      return `
        <tr class="tx-row" data-open-sig="${escapeHtml(tx.signature)}">
          <td class="mono small">
            <strong>${escapeHtml(shortAddr(tx.signature, 7, 5))}</strong>
            <div class="muted">Slot #${formatNum(tx.slot)}</div>
          </td>
          <td><span class="tag ${vClass}">${escapeHtml(formatTxVersion(tx.version))}</span></td>
          <td><span class="tag ${sClass}">${tx.status === 'success' ? 'Success' : 'Failed'}</span></td>
          <td class="num ${deltaClass}">${escapeHtml(tx.solDeltaFormatted)} SOL</td>
          <td>${tokenDeltasHtml}</td>
          <td class="num small">${escapeHtml(tx.feeSol)} SOL</td>
          <td class="num small">${tx.computeUnitsConsumed != null ? `${formatNum(tx.computeUnitsConsumed)} CU` : '—'}</td>
          <td class="small">${escapeHtml(tx.programNames.slice(0, 3).join(', ') || '—')}${tx.programNames.length > 3 ? ` +${tx.programNames.length - 3}` : ''}</td>
          <td class="small muted">${escapeHtml(formatRelativeTime(tx.blockTime))}</td>
        </tr>
      `;
    })
    .join('');

  el.txTbody.querySelectorAll('tr.tx-row').forEach((row) => {
    row.addEventListener('click', () => openTransactionModal(row.dataset.openSig));
  });
}

function renderProgramsTable() {
  const data = state.dashboard;
  if (!data) return;

  const catFilter = el.progCategoryFilter.value;
  const filtered = data.programActivity.programs.filter((p) =>
    catFilter === 'all' ? true : p.category === catFilter,
  );

  if (filtered.length === 0) {
    el.programsTbody.innerHTML = '<tr><td colspan="9" class="muted">Нет активности программ по фильтру.</td></tr>';
    return;
  }

  el.programsTbody.innerHTML = filtered
    .map((p) => {
      const url = explorerUrl('address', p.programId, data.network.cluster);
      const idHtml = url
        ? `<a href="${url}" target="_blank" rel="noreferrer">${escapeHtml(shortAddr(p.programId, 5, 5))}</a>`
        : escapeHtml(shortAddr(p.programId, 5, 5));

      const ixChips = p.instructionTypes
        .slice(0, 4)
        .map((ix) => `<span class="tag">${escapeHtml(ix.name)} ×${ix.count}</span>`)
        .join('');

      const rateClass = p.successRatePct >= 90 ? 'tag-green' : 'tag-amber';

      return `
        <tr>
          <td>
            <strong>${escapeHtml(p.name)}</strong>
            <div class="mono small muted">${idHtml}</div>
          </td>
          <td><span class="tag tag-purple">${escapeHtml(p.category)}</span></td>
          <td class="num"><strong>${p.totalCalls}</strong></td>
          <td class="num small">${p.topLevelCalls} / <span style="color:var(--cyan)">${p.cpiCalls}</span></td>
          <td class="num">${p.txCount}</td>
          <td class="num"><span class="tag ${rateClass}">${p.successRatePct}%</span></td>
          <td class="num small">${p.avgComputeUnits ? `${formatNum(p.avgComputeUnits)} CU` : '—'}</td>
          <td><div class="ext-chips">${ixChips}</div></td>
          <td style="min-width:110px;">
            <div class="small mono">${p.sharePct}%</div>
            <div class="mini-progress" style="margin-top:4px;">
              <div class="mini-progress-fill" style="width:${Math.min(100, p.sharePct)}%"></div>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderTelemetryTable() {
  const data = state.dashboard;
  if (!data) return;

  el.rpcTelemetryTbody.innerHTML = data.rpcTelemetry
    .map(
      (rec) => `
      <tr>
        <td class="mono small muted">${escapeHtml(rec.id)}</td>
        <td class="mono small"><strong>${escapeHtml(rec.method)}</strong></td>
        <td class="small">${escapeHtml(rec.summary)}</td>
        <td class="num small">${rec.durationMs} ms</td>
        <td><span class="tag ${rec.ok ? 'tag-green' : 'tag-red'}">${rec.ok ? 'OK' : 'ERR'}</span></td>
      </tr>
    `,
    )
    .join('');
}

function openTransactionModal(sig) {
  const data = state.dashboard;
  if (!data) return;
  const tx = data.transactions.find((t) => t.signature === sig);
  if (!tx) return;

  const url = explorerUrl('tx', tx.signature, data.network.cluster);
  el.txModalSig.innerHTML = url
    ? `${escapeHtml(tx.signature)} · <a href="${url}" target="_blank" rel="noreferrer">Открыть в Solana Explorer ↗</a>`
    : escapeHtml(tx.signature);

  const cfgHtml = tx.transactionConfig
    ? `
      <div class="card" style="padding:12px 14px;background:rgba(20,241,149,0.06);border-color:rgba(20,241,149,0.28);">
        <strong style="font-size:13px;color:var(--green);">Transaction v1 Config (SIMD-0385)</strong>
        <div class="detail-grid" style="margin-top:8px;">
          <div class="detail-box"><div class="label">computeUnitLimit</div><div class="val">${tx.transactionConfig.computeUnitLimit ?? 'null'}</div></div>
          <div class="detail-box"><div class="label">priorityFeeLamports</div><div class="val">${escapeHtml(tx.transactionConfig.priorityFeeLamports ?? 'null')}</div></div>
          <div class="detail-box"><div class="label">loadedAccountsDataSizeLimit</div><div class="val">${tx.transactionConfig.loadedAccountsDataSizeLimit ?? 'null'}</div></div>
        </div>
      </div>
    `
    : '';

  const instructionsHtml = tx.instructions.length
    ? tx.instructions
        .map(
          (ix, idx) => `
          <div class="ix-row ${ix.isInner ? 'inner' : ''}">
            <div>
              <strong>#${idx + 1} ${escapeHtml(ix.programName)}</strong>
              <span class="tag ${ix.isInner ? 'tag-cyan' : 'tag-purple'}" style="margin-left:6px;">
                ${ix.isInner ? `CPI depth ${ix.depth}` : 'Top-level'}
              </span>
              <div class="mono small muted">${escapeHtml(ix.programId)}</div>
            </div>
            <span class="tag">${escapeHtml(ix.instructionType)}</span>
          </div>
        `,
        )
        .join('')
    : '<p class="muted">Инструкции не разобраны.</p>';

  const logsHtml = tx.logsPreview.length
    ? `<pre class="code-box">${escapeHtml(tx.logsPreview.join('\n'))}</pre>`
    : '<p class="muted small">Логи программы отсутствуют.</p>';

  el.txModalBody.innerHTML = `
    <div class="detail-grid">
      <div class="detail-box"><div class="label">Статус / Версия</div><div class="val">${escapeHtml(tx.status.toUpperCase())} · ${escapeHtml(formatTxVersion(tx.version))}</div></div>
      <div class="detail-box"><div class="label">Slot / Время</div><div class="val">#${formatNum(tx.slot)} · ${escapeHtml(formatRelativeTime(tx.blockTime))}</div></div>
      <div class="detail-box"><div class="label">SOL Δ / Комиссия / CU</div><div class="val">${escapeHtml(tx.solDeltaFormatted)} SOL · ${escapeHtml(tx.feeSol)} fee · ${tx.computeUnitsConsumed != null ? `${formatNum(tx.computeUnitsConsumed)} CU` : '—'}</div></div>
    </div>
    ${tx.errorText ? `<div class="error-box">Ошибка исполнения: ${escapeHtml(tx.errorText)}</div>` : ''}
    ${tx.memo ? `<div class="warnings-box">Memo: ${escapeHtml(tx.memo)}</div>` : ''}
    ${cfgHtml}
    <div>
      <h3 style="margin:0 0 8px;font-size:14px;">Стек инструкций (${tx.instructions.length})</h3>
      <div class="ix-stack">${instructionsHtml}</div>
    </div>
    <div>
      <h3 style="margin:0 0 8px;font-size:14px;">Program Logs (${tx.logCount})</h3>
      ${logsHtml}
    </div>
  `;

  el.txModal.classList.remove('hidden');
}

function closeTransactionModal() {
  el.txModal.classList.add('hidden');
}

function buildRpcPayloadForMethod(method) {
  const addr = el.addressInput.value.trim() || state.dashboard?.targetAddress || '';
  switch (method) {
    case 'getBalance':
    case 'getAccountInfo':
      return method === 'getAccountInfo' ? [addr, { encoding: 'jsonParsed' }] : [addr];
    case 'getSignaturesForAddress':
      return [addr, { limit: 5 }];
    case 'getRecentPerformanceSamples':
      return [4];
    default:
      return [];
  }
}

function updateCurlPreview() {
  const method = el.rpcMethodSelect.value;
  const params = buildRpcPayloadForMethod(method);
  const rpcUrl = state.dashboard?.network?.rpcUrl || 'https://api.mainnet-beta.solana.com';
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
  el.rpcCurlPreview.textContent = `curl -s ${rpcUrl} -X POST -H "Content-Type: application/json" -d '${body}'`;
}

async function runInteractiveRpc() {
  const method = el.rpcMethodSelect.value;
  const cluster = el.clusterSelect.value;
  const rpcUrl = el.customRpcInput.value.trim();
  const params = buildRpcPayloadForMethod(method);

  el.rpcResultOutput.textContent = 'Выполнение JSON-RPC запроса...';
  try {
    const res = await fetch('/api/rpc/raw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cluster, rpcUrl, method, params }),
    });
    const json = await res.json();
    el.rpcResultOutput.textContent = JSON.stringify(json, null, 2);
  } catch (err) {
    el.rpcResultOutput.textContent = `Ошибка: ${err instanceof Error ? err.message : String(err)}`;
  }
}

async function loadDashboard() {
  const address = el.addressInput.value.trim();
  const cluster = el.clusterSelect.value;
  const limit = el.limitSelect.value;
  const customRpcUrl = el.customRpcInput.value.trim();

  showError('');
  setLoading(true);

  try {
    const params = new URLSearchParams({
      address,
      cluster,
      limit,
    });
    if (cluster === 'custom' && customRpcUrl) {
      params.set('rpcUrl', customRpcUrl);
    }

    const res = await fetch(`/api/dashboard?${params.toString()}`);
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || `HTTP ${res.status}`);
    }
    renderDashboard(payload);
  } catch (err) {
    el.networkStatusPill.className = 'status-pill status-error';
    el.networkStatusText.textContent = 'Ошибка RPC';
    showError(err instanceof Error ? err.message : String(err));
  } finally {
    setLoading(false);
  }
}

async function connectBrowserWallet() {
  const provider = window.phantom?.solana ?? window.solana;
  if (!provider?.connect) {
    showError('Кошелёк (Phantom / Solflare) не обнаружен в браузере. Вставьте любой адрес вручную или выберите пресет.');
    return;
  }
  try {
    const resp = await provider.connect();
    const pubkey = resp?.publicKey?.toString?.() ?? provider.publicKey?.toString?.();
    if (!pubkey) {
      throw new Error('Не удалось получить публичный ключ кошелька');
    }
    el.addressInput.value = pubkey;
    if (el.clusterSelect.value === 'demo') {
      el.clusterSelect.value = 'mainnet-beta';
    }
    el.connectWalletBtn.textContent = `Кошелёк: ${shortAddr(pubkey)}`;
    await loadDashboard();
  } catch (err) {
    showError(`Подключение кошелька отменено: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function init() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab));
  });

  el.clusterSelect.addEventListener('change', () => {
    el.customRpcRow.classList.toggle('hidden', el.clusterSelect.value !== 'custom');
    updateCurlPreview();
  });

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    loadDashboard();
  });

  el.refreshBtn.addEventListener('click', loadDashboard);
  el.connectWalletBtn.addEventListener('click', connectBrowserWallet);

  el.tokenSearch.addEventListener('input', renderTokensTable);
  el.tokenStandardFilter.addEventListener('change', renderTokensTable);
  el.tokenHideZero.addEventListener('change', renderTokensTable);
  el.txStatusFilter.addEventListener('change', renderTransactionsTable);
  el.txVersionFilter.addEventListener('change', renderTransactionsTable);
  el.progCategoryFilter.addEventListener('change', renderProgramsTable);

  el.rpcMethodSelect.addEventListener('change', updateCurlPreview);
  el.runRpcBtn.addEventListener('click', runInteractiveRpc);
  el.copyCurlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el.rpcCurlPreview.textContent);
      el.copyCurlBtn.textContent = 'Скопировано!';
      setTimeout(() => {
        el.copyCurlBtn.textContent = 'Копировать cURL';
      }, 1500);
    } catch {
      // ignore clipboard restrictions
    }
  });

  el.txModalBackdrop.addEventListener('click', closeTransactionModal);
  el.txModalClose.addEventListener('click', closeTransactionModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeTransactionModal();
  });

  try {
    const presetsRes = await fetch('/api/presets');
    const presetsData = await presetsRes.json();
    state.presets = presetsData.presets ?? [];
    state.clusters = presetsData.clusters ?? [];

    const firstPreset = state.presets[0];
    if (firstPreset) {
      el.addressInput.value = firstPreset.address;
      el.clusterSelect.value = firstPreset.cluster;
    }
    renderPresets();
    updateCurlPreview();
    await loadDashboard();
  } catch (err) {
    showError(`Не удалось инициализировать дашборд: ${err instanceof Error ? err.message : String(err)}`);
  }
}

init();
