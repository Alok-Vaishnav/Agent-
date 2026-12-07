import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { DailyUsage } from '../models/DailyUsage.js';
import { User } from '../models/User.js';
import { Conversation } from '../models/Conversation.js';
import { log, logError } from '../utils/logger.js';

let connectionListenersRegistered = false;

export async function connectDatabase() {
  if (!connectionListenersRegistered) {
    mongoose.connection.on('disconnected', () => {
      log('ERROR', undefined, 'DATABASE', 'MongoDB connection lost.', { state: mongoose.connection.readyState });
    });
    mongoose.connection.on('reconnected', () => {
      log('INFO', undefined, 'DATABASE', 'MongoDB reconnected successfully.', { state: mongoose.connection.readyState });
    });
    mongoose.connection.on('error', (error) => {
      logError(undefined, 'DATABASE', 'MongoDB connection error.', error, { state: mongoose.connection.readyState });
    });
    connectionListenersRegistered = true;
  }

  if (!config.mongoUri) {
    log('ERROR', undefined, 'DATABASE', 'MongoDB is not configured; MONGODB_URI is missing.');
    throw new Error('MONGODB_URI is missing. Add your MongoDB connection string to backend/.env.');
  }
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random value with at least 32 characters.');
  }

  try {
    await mongoose.connect(config.mongoUri);
    await Promise.all([User.init(), DailyUsage.init(), Conversation.init()]);
    log('INFO', undefined, 'DATABASE', 'MongoDB connection established.', { state: mongoose.connection.readyState });
  } catch (error) {
    logError(undefined, 'DATABASE', 'MongoDB connection failed.', error, { state: mongoose.connection.readyState });
    throw error;
  }
}
