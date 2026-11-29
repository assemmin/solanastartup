import { DEMO_ADDRESS, buildDemoDashboard } from './demo.js';
import { CLUSTERS, shortenAddress } from './registry.js';
import { buildDashboardFromExecutor, createKitRpcExecutor, resolveClusterEndpoint } from './rpc.js';
import type { ClusterId } from './types.js';

async function main() {
  const args = process.argv.slice(2);
  const targetAddress = args[0] ?? DEMO_ADDRESS;
  const clusterArg = (args[1] ?? (args[0] ? 'mainnet-beta' : 'demo')) as ClusterId;
  const limit = Number.parseInt(args[2] ?? '10', 10) || 10;

  const cluster: ClusterId = clusterArg in CLUSTERS ? clusterArg : 'mainnet-beta';

  const dashboard =
    cluster === 'demo'
      ? await buildDemoDashboard(targetAddress, limit)
      : await (() => {
          const resolved = resolveClusterEndpoint(cluster);
          return buildDashboardFromExecutor(createKitRpcExecutor(resolved.rpcUrl), {
            targetAddress,
            cluster: resolved.clusterId,
            clusterLabel: resolved.label,
            rpcUrl: resolved.rpcUrl,
            limit,
          });
        })();

  console.log('\n============================================================');
  console.log(` 10week — Solana RPC, API & Blockchain Data Inspector`);
  console.log('============================================================');
  console.log(`Кластер:   ${dashboard.network.clusterLabel} (${dashboard.network.rpcUrl})`);
  console.log(`Слот/Эпоха: #${dashboard.network.slot ?? '—'} · Эпоха ${dashboard.network.epoch ?? '—'} (${dashboard.network.epochProgressPct ?? '—'}%)`);
  console.log(`Адрес:     ${dashboard.targetAddress}`);
  console.log(`Тип:       ${dashboard.account.accountType} (Owner: ${dashboard.account.ownerProgramName ?? '—'})`);
  console.log(`Баланс:    ${dashboard.account.solFormatted} SOL (${dashboard.account.lamports} lamports)`);

  console.log(`\n--- Токены (${dashboard.tokens.totalAccounts} всего, ненулевых: ${dashboard.tokens.nonZeroAccounts}) ---`);
  if (dashboard.tokens.holdings.length === 0) {
    console.log('  Токен-аккаунты не найдены.');
  } else {
    for (const token of dashboard.tokens.holdings.slice(0, 12)) {
      const ext = token.extensions.length > 0 ? ` [${token.extensions.join(', ')}]` : '';
      console.log(
        `  ${token.symbol.padEnd(12)} ${token.uiAmountString.padStart(14)}  (${token.programVariant})${ext}  mint=${shortenAddress(token.mint)}`,
      );
    }
  }

  console.log(
    `\n--- Транзакции (${dashboard.txStats.totalFetched}, успех: ${dashboard.txStats.successRatePct}%, v1=${dashboard.txStats.versionBreakdown.v1} / v0=${dashboard.txStats.versionBreakdown.v0} / legacy=${dashboard.txStats.versionBreakdown.legacy}) ---`,
  );
  for (const tx of dashboard.transactions.slice(0, 10)) {
    const cu = tx.computeUnitsConsumed != null ? `${tx.computeUnitsConsumed} CU` : '— CU';
    const verLabel = tx.version === 'legacy' ? 'legacy' : `v${tx.version}`;
    console.log(
      `  [${tx.status.toUpperCase().padEnd(7)}] ${verLabel.padEnd(6)} ${shortenAddress(tx.signature, 8, 6)}  SOL: ${tx.solDeltaFormatted.padStart(10)}  ${cu.padStart(10)}  ${tx.programNames.join(', ')}`,
    );
  }

  console.log(
    `\n--- Активность программ (${dashboard.programActivity.uniquePrograms} программ, ${dashboard.programActivity.totalInstructions} инструкций: ${dashboard.programActivity.totalTopLevel} top-level + ${dashboard.programActivity.totalCpi} CPI) ---`,
  );
  for (const prog of dashboard.programActivity.programs.slice(0, 10)) {
    console.log(
      `  ${prog.name.padEnd(26)} ${String(prog.totalCalls).padStart(3)} вызов(ов) (${prog.sharePct}%)  [top=${prog.topLevelCalls}, cpi=${prog.cpiCalls}]  успех=${prog.successRatePct}%`,
    );
  }
  console.log('');
}

main().catch((err) => {
  console.error('Ошибка 10week CLI:', err instanceof Error ? err.message : err);
  process.exit(1);
});
