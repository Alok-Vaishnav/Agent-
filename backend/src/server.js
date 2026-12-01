import app from './app.js';
import { config } from './config/env.js';
import { connectDatabase } from './database/connect.js';
import { logNvidiaConfiguration } from './services/nvidiaService.js';

async function startServer() {
  await connectDatabase();
  logNvidiaConfiguration();
  app.listen(config.port, () => {
    console.log(`Server is running on http://localhost:${config.port}`);
  });
}

startServer().catch((error) => {
  console.error('Backend startup failed. Check MongoDB configuration and database connectivity.');
  process.exitCode = 1;
});
