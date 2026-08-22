// Registered as a Jest "setupFiles" entry (see package.json).
// Runs before the test framework and before any test file's imports are
// evaluated, so process.env is populated before src/config/prisma.js and
// src/config/redis.js construct their clients.
import dotenv from 'dotenv'
import path from 'node:path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.test') })

process.env.NODE_ENV = 'test'

if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL is not set. Copy .env.test.example to .env.test and point it ' +
    'at a throwaway Postgres database before running the test suite.'
  )
}

if (!process.env.REDIS_URL) {
  throw new Error(
    'REDIS_URL is not set. Copy .env.test.example to .env.test and point it ' +
    'at a throwaway Redis instance before running the test suite.'
  )
}
