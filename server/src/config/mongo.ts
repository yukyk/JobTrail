import mongoose from 'mongoose'

export async function connectMongo(uri: string) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
}

export async function pingMongo() {
  if (!mongoose.connection.db) throw new Error('Mongo is not connected')
  await mongoose.connection.db.admin().ping()
}

export const closeMongo = () => mongoose.disconnect()
