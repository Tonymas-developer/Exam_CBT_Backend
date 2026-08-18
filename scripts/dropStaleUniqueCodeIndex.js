
require("dotenv").config();
const mongoose = require("mongoose");

async function main() {
  if (!process.env.MONGO_URI) {
    console.error("✗ MONGO_URI is not set in your .env file.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB.");

  const collection = mongoose.connection.db.collection("students");
  const indexes = await collection.indexes();

  const staleIndex = indexes.find((idx) => idx.key && "uniqueCode" in idx.key);

  if (!staleIndex) {
    console.log("✓ No stale 'uniqueCode' index found — nothing to do.");
  } else {
    console.log(`Found stale index "${staleIndex.name}". Dropping it...`);
    await collection.dropIndex(staleIndex.name);
    console.log(`✓ Dropped index "${staleIndex.name}".`);
  }

  console.log("\nRemaining indexes on 'students':");
  console.log((await collection.indexes()).map((i) => i.name));

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("✗ Failed to drop stale index:", err.message);
  process.exit(1);
});
