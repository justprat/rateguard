import request from 'supertest'
import app from '../../src/app.js'
import { prisma } from './db.js'

// Goes through the real /auth/register endpoint (bcrypt hashing, JWT
// signing, API key generation) rather than reimplementing that logic here —
// keeps the factory honest and in sync with the real code path.
export const registerUser = async (overrides = {}) => {
  const email = overrides.email ?? `user-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`
  const password = overrides.password ?? 'secret123'

  const res = await request(app).post('/auth/register').send({ email, password })
  if (res.status !== 201) {
    throw new Error(`registerUser helper failed: ${res.status} ${JSON.stringify(res.body)}`)
  }

  const user = await prisma.user.findUnique({ where: { email } })

  return {
    id: user.id,
    email,
    password,
    token: res.body.token,
    apiKey: res.body.apiKey,
  }
}

// Inserts a Limiter row directly — used when a test just needs a limiter to
// exist and isn't specifically testing the create-limiter endpoint.
export const createLimiter = async (userId, overrides = {}) => {
  return prisma.limiter.create({
    data: {
      userId,
      name: overrides.name ?? 'test-limiter',
      limit: overrides.limit ?? 5,
      window: overrides.window ?? 60,
    },
  })
}
