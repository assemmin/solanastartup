import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, getAccount, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { assert } from "chai";
import { CpiComposer } from "../target/types/cpi_composer";

const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

describe("cpi_composer", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.CpiComposer as Program<CpiComposer>;

  const treasury = Keypair.generate();
  const user = Keypair.generate();
  const FEE = new BN(0.1 * LAMPORTS_PER_SOL);
  const REWARD = new BN(100_000_000); // 100 токенов (6 decimals)

  const [config] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
  const [rewardMint] = PublicKey.findProgramAddressSync([Buffer.from("reward_mint")], program.programId);

  before(async () => {
    const sig = await provider.connection.requestAirdrop(user.publicKey, 2 * LAMPORTS_PER_SOL);
    await provider.connection.confirmTransaction(sig, "confirmed");
  });

  it("initialize", async () => {
    await program.methods
      .initialize(FEE, REWARD)
      .accounts({
        authority: provider.wallet.publicKey,
        config,
        rewardMint,
        treasury: treasury.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    const cfg = await program.account.config.fetch(config);
    assert.equal(cfg.feeLamports.toString(), FEE.toString());
  });

  it("pay_with_receipt: SOL -> казна, токены -> пользователю, memo в логах", async () => {
    const ata = getAssociatedTokenAddressSync(rewardMint, user.publicKey);

    const sig = await program.methods
      .payWithReceipt("order #42")
      .accounts({
        payer: user.publicKey,
        config,
        treasury: treasury.publicKey,
        rewardMint,
        payerRewardAta: ata,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        memoProgram: MEMO_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    assert.equal(await provider.connection.getBalance(treasury.publicKey), FEE.toNumber());
    assert.equal((await getAccount(provider.connection, ata)).amount.toString(), REWARD.toString());

        await provider.connection.confirmTransaction(sig, "confirmed");

    let tx = null;
    for (let i = 0; i < 10 && !tx; i++) {
      tx = await provider.connection.getTransaction(sig, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (!tx) await new Promise((r) => setTimeout(r, 500));
    }
    assert.isNotNull(tx, "transaction not found");
    const logs = tx!.meta!.logMessages!.join("\n");
    assert.include(logs, "order #42");            // Memo
    assert.include(logs, "Program log: Instruction: MintTo"); // Token
  });
});
