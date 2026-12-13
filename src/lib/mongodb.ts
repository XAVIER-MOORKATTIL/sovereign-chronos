import { MongoClient, ServerApiVersion } from 'mongodb';

const uri: string = process.env.MONGODB_URI || "";
const dbName: string = process.env.MONGODB_DB || "sovereign_chronos";

const options = {
  serverSelectionTimeoutMS: 5000,
  serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
};

declare global {
  var _mongoClient: MongoClient | undefined;
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

function getClientPromise(): Promise<MongoClient> {
  if (global._mongoClientPromise) return global._mongoClientPromise;
  if (!uri) throw new Error("Please add MONGODB_URI to .env.local");
  const client = new MongoClient(uri, options);
  global._mongoClient = client;
  global._mongoClientPromise = client.connect();
  return global._mongoClientPromise;
}

let clientPromise: Promise<MongoClient> | undefined;
try {
  clientPromise = getClientPromise();
} catch {
  clientPromise = undefined;
}

export async function getDb() {
  const client = await (clientPromise ?? getClientPromise());
  return client.db(dbName);
}

export async function ensureChronosIndexes(): Promise<void> {
  const db = await getDb();
  await db.collection("autonomous_beacons").createIndex({ timestamp: 1 });
  await db.collection("autonomous_beacons").createIndex({ region: 1 });
  await db.collection("hlc_spectrum_ledger").createIndex({ hlcTimestamp: 1 });
  await db
    .collection("hlc_spectrum_ledger")
    .createIndex({ resourceBlockId: 1 }, { unique: true });
  await db.collection("handover_events").createIndex({ createdAt: 1 });
}

export default clientPromise;