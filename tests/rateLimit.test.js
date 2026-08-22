// Core rate limiting tests — most important file
// Run: npm test  (requires a running test Postgres + Redis — see README "Testing")
import request from 'supertest'
import app from '../src/app.js'
import { prisma, cleanDatabase } from './helpers/db.js'
import { redis, flushRedis } from './helpers/redis.js'
import { registerUser, createLimiter } from './helpers/factories.js'

beforeEach(async () => {
  await cleanDatabase()
  await flushRedis()
})

afterAll(async () => {
  await cleanDatabase()
  await flushRedis()
  await prisma.$disconnect()
  redis.disconnect()
})

describe('POST /check', () => {
  it('should allow requests under the limit', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id, { limit: 5, window: 60 })

    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/check')
        .set('x-api-key', user.apiKey)
        .send({ limiterId: limiter.id, targetUserId: 'user-1' })

      expect(res.status).toBe(200)
      expect(res.body.allowed).toBe(true)
    }
  })

  it('should block the 6th request when limit is 5', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id, { limit: 5, window: 60 })

    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/check')
        .set('x-api-key', user.apiKey)
        .send({ limiterId: limiter.id, targetUserId: 'user-1' })
    }

    const res = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-1' })

    expect(res.status).toBe(429)
    expect(res.body.allowed).toBe(false)
    expect(res.body.remaining).toBe(0)
  })

  it('should reset count after window expires', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id, { limit: 1, window: 1 }) // 1s window

    const first = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-1' })
    expect(first.body.allowed).toBe(true)

    const blocked = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-1' })
    expect(blocked.body.allowed).toBe(false)

    await new Promise((resolve) => setTimeout(resolve, 1200)) // wait out the window

    const afterWindow = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-1' })
    expect(afterWindow.body.allowed).toBe(true)
  }, 10000)

  it('should track limits per targetUserId independently', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id, { limit: 1, window: 60 })

    const userA = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-A' })
    expect(userA.body.allowed).toBe(true)

    const userAAgain = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-A' })
    expect(userAAgain.body.allowed).toBe(false)

    const userB = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: limiter.id, targetUserId: 'user-B' })
    expect(userB.body.allowed).toBe(true)
  })

  it('should reject request without API key', async () => {
    const res = await request(app)
      .post('/check')
      .send({ limiterId: '00000000-0000-0000-0000-000000000000', targetUserId: 'user-1' })

    expect(res.status).toBe(401)
  })

  it('should reject invalid limiterId', async () => {
    const user = await registerUser()

    const res = await request(app)
      .post('/check')
      .set('x-api-key', user.apiKey)
      .send({ limiterId: '00000000-0000-0000-0000-000000000000', targetUserId: 'user-1' })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/limiter not found/i)
  })

  it('should handle concurrent requests without exceeding limit', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id, { limit: 10, window: 60 })

    // Fire 20 simultaneous check requests at a limiter capped at 10 — this
    // is the real proof the Lua INCR+EXPIRE script is atomic. A naive
    // read-then-write implementation would let far more than 10 through
    // under concurrent load.
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post('/check')
          .set('x-api-key', user.apiKey)
          .send({ limiterId: limiter.id, targetUserId: 'burst-user' })
      )
    )

    const allowed = results.filter((r) => r.body.allowed === true)
    const blocked = results.filter((r) => r.body.allowed === false)

    expect(allowed).toHaveLength(10)
    expect(blocked).toHaveLength(10)
  })
})
