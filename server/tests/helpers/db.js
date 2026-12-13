import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../../src/config/db.js';

let mongoServer;

export async function startMemoryMongo() {
  mongoServer = await MongoMemoryServer.create({
    binary: {
      version: '7.0.14'
    }
  });
  await connectDb(mongoServer.getUri());
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.createIndexes())
  );
}

export async function clearMemoryMongo() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function stopMemoryMongo() {
  await disconnectDb();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = undefined;
  }
}
