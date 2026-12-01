import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || process.env.CLIENT_URL || 'http://localhost:3000',
  nvidiaApiKey: process.env.NVIDIA_API_KEY,
  nvidiaModel: process.env.NVIDIA_MODEL || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  defaultAiProvider: process.env.DEFAULT_AI_PROVIDER || 'gemini',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  isProduction: process.env.NODE_ENV === 'production',
};
