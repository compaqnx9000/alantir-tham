import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 4000,
  databaseUrl: process.env.DATABASE_URL || 'postgres://sa:sa123@localhost:5432/sa',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: '24h',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:5000',
  aisstreamApiKey: process.env.AISSTREAM_API_KEY || '',
};
