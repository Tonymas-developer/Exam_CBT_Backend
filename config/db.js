const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
    });
    console.log(`MongoDB connected: ${conn.connection.host}`);
    await dropStaleIndexes(conn.connection);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

async function dropStaleIndexes(connection) {
  const known = [
    { collection: "students", staleField: "uniqueCode" },
  ];

  for (const { collection, staleField } of known) {
    try {
      const coll = connection.db.collection(collection);
      const indexes = await coll.indexes();
      const stale = indexes.find((idx) => idx.key && staleField in idx.key);
      if (stale) {
        await coll.dropIndex(stale.name);
        console.log(`Dropped stale index "${stale.name}" on "${collection}" (leftover from a past field rename).`);
      }
    } catch (err) {
      console.warn(`Could not check/drop stale index on "${collection}": ${err.message}`);
    }
  }
}

module.exports = connectDB;
