import { AnchorProvider, BN, Program, Idl } from "@coral-xyz/anchor";
import {
  Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, clusterApiUrl,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import idl from "./idl.json";
import "./style.css";

// ---------- конфигурация ----------
const params = new URLSearchParams(location.search);
const rpcParam = params.get("rpc");
const isDevnet = rpcParam === "devnet";
const RPC = isDevnet ? clusterApiUrl("devnet") : rpcParam ?? "http://127.0.0.1:8899";
const connection = new Connection(RPC, "confirmed");

const PROGRAM_ID = new PublicKey((idl as any).address);
const MEMO_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const [CONFIG] = PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID);
const [MINT] = PublicKey.findProgramAddressSync([Buffer.from("reward_mint")], PROGRAM_ID);
const DECIMALS = 1_000_000;

const PROGRAM_NAMES: Record<string, string> = {
  [PROGRAM_ID.toBase58()]: "cpi_composer",
  [SystemProgram.programId.toBase58()]: "System Program",
  [TOKEN_PROGRAM_ID.toBase58()]: "SPL Token",
  [ASSOCIATED_TOKEN_PROGRAM_ID.toBase58()]: "Associated Token",
  [MEMO_ID.toBase58()]: "Memo",
};

// ---------- состояние ----------
let phantom: any = null;
let pubkey: PublicKey | null = null;
let program: Program | null = null;
let cfg: any = null;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const short = (k: PublicKey | string) => { const s = k.toString(); return `${s.slice(0, 4)}…${s.slice(-4)}`; };

function setStatus(msg: string, err = false) {
  const el = $("status");
  el.textContent = msg;
  el.className = "status" + (err ? " err" : "");
}
const errText = (e: any) => e?.message ?? String(e);

function explorerUrl(sig: string) {
  const cluster = isDevnet ? "devnet" : `custom&customUrl=${encodeURIComponent(RPC)}`;
  return `https://explorer.solana.com/tx/${sig}?cluster=${cluster}`;
}

// ---------- подключение ----------
async function connect() {
  const p = (window as any).phantom?.solana ?? (window as any).solana;
  if (!p) return setStatus("Phantom не найден. Установите расширение с phantom.app и обновите страницу.", true);
  try {
    const res = await p.connect();
    phantom = p;
    pubkey = res.publicKey as PublicKey;
    const wallet = {
      publicKey: pubkey,
      signTransaction: (t: any) => p.signTransaction(t),
      signAllTransactions: (t: any) => p.signAllTransactions(t),
    };
    const provider = new AnchorProvider(connection, wallet as any, { commitment: "confirmed" });
    program = new Program(idl as Idl, provider);
    $("connect").hidden = true;
    $("airdrop").hidden = false;
    ($("treasury-input") as HTMLInputElement).value = Keypair.generate().publicKey.toBase58();
    await refresh();
    setStatus("");
  } catch (e) {
    setStatus(`Не удалось подключиться: ${errText(e)}`, true);
  }
}

async function refresh() {
  if (!pubkey || !program) return;
  const lamports = await connection.getBalance(pubkey);
  const w = $("wallet");
  w.hidden = false;
  w.textContent = `Кошелёк ${short(pubkey)}, на счёте ${(lamports / LAMPORTS_PER_SOL).toFixed(3)} SOL`;

  try { cfg = await (program.account as any).config.fetch(CONFIG); } catch { cfg = null; }
  $("setup").hidden = !!cfg;
  $("pay-form").hidden = !cfg;
  if (!cfg) return;

  $("price").textContent =
    `Комиссия ${cfg.feeLamports.toNumber() / LAMPORTS_PER_SOL} SOL, в награду ${cfg.rewardAmount.toNumber() / DECIMALS} токенов.`;

  let tokens = 0;
  try {
    const acc = await getAccount(connection, getAssociatedTokenAddressSync(MINT, pubkey));
    tokens = Number(acc.amount) / DECIMALS;
  } catch { /* токен-аккаунта ещё нет */ }
  const treasury = await connection.getBalance(cfg.treasury);
  $("balances").textContent =
    `У вас ${tokens} токенов. В казне ${(treasury / LAMPORTS_PER_SOL).toFixed(3)} SOL.`;
}

// ---------- действия ----------
async function airdrop() {
  if (!pubkey) return;
  try {
    setStatus("Запрашиваю тестовые SOL…");
    const sig = await connection.requestAirdrop(pubkey, 2 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(sig, "confirmed");
    await refresh();
    setStatus("Тестовые SOL получены.");
  } catch (e) {
    setStatus(`Не удалось получить SOL: ${errText(e)}`, true);
  }
}

async function setup(ev: Event) {
  ev.preventDefault();
  if (!program || !pubkey) return;
  const btn = $<HTMLButtonElement>("setup-btn");
  btn.disabled = true;
  try {
    const fee = Number(($("fee-input") as HTMLInputElement).value);
    const reward = Number(($("reward-input") as HTMLInputElement).value);
    const treasury = new PublicKey(($("treasury-input") as HTMLInputElement).value.trim());
    setStatus("Подтвердите настройку в Phantom…");
    await program.methods
      .initialize(new BN(Math.round(fee * LAMPORTS_PER_SOL)), new BN(Math.round(reward * DECIMALS)))
      .accounts({
        authority: pubkey, config: CONFIG, rewardMint: MINT, treasury,
        tokenProgram: TOKEN_PROGRAM_ID, systemProgram: SystemProgram.programId,
      })
      .rpc();
    await refresh();
    setStatus("Касса настроена. Можно оплачивать.");
  } catch (e) {
    setStatus(`Не удалось настроить кассу: ${errText(e)}`, true);
  } finally {
    btn.disabled = false;
  }
}

async function pay(ev: Event) {
  ev.preventDefault();
  if (!program || !pubkey || !cfg) return;
  const btn = $<HTMLButtonElement>("pay-btn");
  btn.disabled = true;
  const note = ($("note") as HTMLInputElement).value.trim() || "заказ";
  try {
    setStatus("Подтвердите платёж в Phantom…");
    const sig = await program.methods
      .payWithReceipt(note)
      .accounts({
        payer: pubkey, config: CONFIG, treasury: cfg.treasury, rewardMint: MINT,
        payerRewardAta: getAssociatedTokenAddressSync(MINT, pubkey),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        memoProgram: MEMO_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    setStatus("Платёж отправлен, жду подтверждения…");
    await connection.confirmTransaction(sig, "confirmed");
    const logs = await fetchLogs(sig);
    renderReceipt(sig, note, logs);
    await refresh();
    setStatus("Готово. Чек справа.");
  } catch (e) {
    setStatus(`Платёж не прошёл: ${errText(e)}`, true);
  } finally {
    btn.disabled = false;
  }
}

async function fetchLogs(sig: string): Promise<string[]> {
  for (let i = 0; i < 12; i++) {
    const tx = await connection.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (tx?.meta?.logMessages) return tx.meta.logMessages;
    await new Promise((r) => setTimeout(r, 500));
  }
  return [];
}

// ---------- чек ----------
type Call = { id: string; depth: number; ix: string };

function parseCalls(logs: string[]): Call[] {
  const calls: Call[] = [];
  for (const l of logs) {
    const inv = l.match(/^Program (\w+) invoke \[(\d+)\]/);
    if (inv) { calls.push({ id: inv[1], depth: Number(inv[2]), ix: "" }); continue; }
    const ix = l.match(/^Program log: Instruction: (.+)$/);
    if (ix && calls.length) calls[calls.length - 1].ix = ix[1];
    if (l.startsWith("Program log: Memo") && calls.length) calls[calls.length - 1].ix = "запись чека";
  }
  return calls;
}

function renderEmptyTape() {
  const tape = $("tape");
  tape.innerHTML = "";
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = "Здесь появится чек: сумма, награда и цепочка программ, которые вызвал ваш платёж.";
  tape.appendChild(p);
}

function renderReceipt(sig: string, note: string, logs: string[]) {
  const tape = $("tape");
  tape.innerHTML = "";
  let n = 0;
  const push = (el: HTMLElement) => { el.style.animationDelay = `${n++ * 110}ms`; tape.appendChild(el); };
  const row = (cls: string, left: string, right = "") => {
    const d = document.createElement("div");
    d.className = `line ${cls}`;
    const a = document.createElement("span"); a.textContent = left;
    d.appendChild(a);
    if (right) { const b = document.createElement("span"); b.textContent = right; d.appendChild(b); }
    push(d);
  };
  const rule = () => { const d = document.createElement("div"); d.className = "line rule"; push(d); };

  row("title", "Чек об оплате");
  row("", note);
  rule();
  row("", "Оплата", `${cfg.feeLamports.toNumber() / LAMPORTS_PER_SOL} SOL`);
  row("", "Награда", `${cfg.rewardAmount.toNumber() / DECIMALS} токенов`);
  rule();
  row("", "Вызвано программ");
  for (const c of parseCalls(logs)) {
    const name = PROGRAM_NAMES[c.id] ?? short(c.id);
    row("call", `${"  ".repeat(c.depth - 1)}${c.depth > 1 ? "└ " : ""}${name}`, c.ix);
  }
  rule();

  const stamp = document.createElement("div");
  stamp.className = "stamp";
  stamp.textContent = "оплачено";
  push(stamp);

  const s = document.createElement("div");
  s.className = "line sig";
  const a = document.createElement("a");
  a.href = explorerUrl(sig); a.target = "_blank"; a.rel = "noopener";
  a.textContent = `Транзакция ${short(sig)}`;
  s.appendChild(a);
  push(s);
}

// ---------- старт ----------
$("connect").addEventListener("click", connect);
$("airdrop").addEventListener("click", airdrop);
$("setup").addEventListener("submit", setup);
$("pay-form").addEventListener("submit", pay);
renderEmptyTape();
