// scripts/create-topic.ts — Create the HCS audit-trail topic (once, testnet).
// Run: npx tsx scripts/create-topic.ts  (from the repo root, with .env filled in)
// Prints the Topic ID — put it in HCS_TOPIC_ID in .env.
import { config } from "../apps/server/src/config";
import { Client, AccountId, PrivateKey, TopicCreateTransaction } from "@hashgraph/sdk";

async function main() {
  if (config.mockMode) {
    console.error("MOCK mode — fill in BUYER_ACCOUNT_ID + BUYER_PRIVATE_KEY in .env first.");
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
  console.error("Failed to create HCS topic:", err?.message ?? err);
  process.exit(1);
});
