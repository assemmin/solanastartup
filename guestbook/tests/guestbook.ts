import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { Guestbook } from "../target/types/guestbook";
import assert from "assert";

describe("guestbook", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.guestbook as Program<Guestbook>;

  const post = async (text: string) => {
    const kp = anchor.web3.Keypair.generate();
    await program.methods
      .post(text)
      .accountsPartial({ message: kp.publicKey })
      .signers([kp])
      .rpc();
    return kp.publicKey;
  };

  it("posts a message", async () => {
    const pk = await post("hello");
    const m = await program.account.message.fetch(pk);
    assert.strictEqual(m.text, "hello");
    assert.strictEqual(
      m.author.toBase58(),
      provider.wallet.publicKey.toBase58()
    );
  });

  it("rejects empty text", async () => {
    let failed = false;
    try {
      await post("");
    } catch (e: any) {
      failed = true;
      assert.ok(e.toString().includes("bad length"));
    }
    assert.ok(failed, "should have thrown");
  });

  it("rejects text over 280", async () => {
    let failed = false;
    try {
      await post("a".repeat(281));
    } catch (e: any) {
      failed = true;
      assert.ok(e.toString().includes("bad length"));
    }
    assert.ok(failed, "should have thrown");
  });
});
