// scripts/create-topic.ts — Buat HCS topic audit trail (sekali, testnet).
// Jalankan: npx tsx scripts/create-topic.ts  (dari root repo, .env terisi)
// Mencetak Topic ID — isi ke HCS_TOPIC_ID di .env.
import { config } from "../apps/server/src/config";
import { Client, AccountId, PrivateKey, TopicCreateTransaction } from "@hashgraph/sdk";

async function main() {
  if (config.mockMode) {
    console.error("Mode MOCK — isi BUYER_ACCOUNT_ID + BUYER_PRIVATE_KEY di .env dulu.");
    process.exit(1);
  }
  const client = Client.forTestnet();
  client.setOperator(
    AccountId.fromString(config.buyer.accountId),
    PrivateKey.fromStringECDSA(config.buyer.privateKey),
  );
  const tx = await new TopicCreateTransaction()
    .setTopicMemo("AgentPay Market audit trail")
    .execute(client);
  const receipt = await tx.getReceipt(client);
  console.log(`HCS_TOPIC_ID=${receipt.topicId?.toString()}`);
  console.log(`tx: ${tx.transactionId.toString()}`);
}

main().catch((err) => {
  console.error("Gagal buat HCS topic:", err?.message ?? err);
  process.exit(1);
});
