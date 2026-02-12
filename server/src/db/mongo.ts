import { MongoClient, Db } from 'mongodb';

let client: MongoClient;
let db: Db;

export async function connectMongo(): Promise<Db> {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/cdocs';
  client = new MongoClient(uri);
  await client.connect();
  db = client.db();

  // Create indexes
  await db.collection('documents').createIndex({ name: 1 });
  await db.collection('documents').createIndex({ updatedAt: -1 });
  await db.collection('documents').createIndex({ ownerId: 1 });
  await db.collection('snapshots').createIndex({ documentName: 1, version: -1 });
  await db.collection('operations').createIndex({ documentName: 1, timestamp: 1 });
  await db.collection('operations').createIndex({ documentName: 1, version: 1 });
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('invites').createIndex({ code: 1 }, { unique: true });
  await db.collection('invites').createIndex({ documentName: 1 });
  await db.collection('invites').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  console.log('✅ Connected to MongoDB');
  return db;
}

export function getDb(): Db {
  if (!db) throw new Error('MongoDB not connected');
  return db;
}

export function getClient(): MongoClient {
  return client;
}
