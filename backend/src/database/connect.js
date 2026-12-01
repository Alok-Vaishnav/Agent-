import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { DailyUsage } from '../models/DailyUsage.js';
import { User } from '../models/User.js';

function safeDatabaseErrorMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB connection string redacted]');
}

let connectionListenersRegistered = false;

export async function connectDatabase() {
  if (!connectionListenersRegistered) {
    mongoose.connection.on('disconnected', () => {
      console.error('[Database] MongoDB connection lost (disconnected).');
    });
    mongoose.connection.on('reconnected', () => {
      console.log('[Database] MongoDB reconnected successfully.');
    });
    mongoose.connection.on('error', (error) => {
      console.error(`[Database] MongoDB connection error (${error?.name || 'Error'}): ${safeDatabaseErrorMessage(error)}`);
    });
    connectionListenersRegistered = true;
  }

  if (!config.mongoUri) {
    console.error('[Database] MongoDB is not connected: MONGODB_URI is missing from backend/.env.');
    throw new Error('MONGODB_URI is missing. Add your MongoDB connection string to backend/.env.');
  }
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random value with at least 32 characters.');
  }

  try {
    await mongoose.connect(config.mongoUri);
    await Promise.all([User.init(), DailyUsage.init()]);
    console.log('[Database] MongoDB connection established successfully.');
  } catch (error) {
    console.error(`[Database] MongoDB connection failed (${error?.name || 'Error'}): ${safeDatabaseErrorMessage(error)}`);
    throw error;
  }
}
