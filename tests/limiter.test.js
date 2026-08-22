// Limiter CRUD tests
// Run: npm test  (requires a running test Postgres + Redis — see README "Testing")
import request from 'supertest'
import app from '../src/app.js'
import { prisma, cleanDatabase } from './helpers/db.js'
import { redis } from './helpers/redis.js'
import { registerUser, createLimiter } from './helpers/factories.js'

beforeEach(async () => {
  await cleanDatabase()
})

afterAll(async () => {
  await cleanDatabase()
  await prisma.$disconnect()
  redis.disconnect()
})

describe('POST /limiters', () => {
  it('should create a limiter with valid JWT', async () => {
    const user = await registerUser()

    const res = await request(app)
      .post('/limiters')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'api-calls', limit: 100, window: 60 })

    expect(res.status).toBe(201)
    expect(res.body.name).toBe('api-calls')
    expect(res.body.limit).toBe(100)
    expect(res.body.window).toBe(60)
    expect(res.body.userId).toBe(user.id)
  })

  it('should reject missing fields', async () => {
    const user = await registerUser()

    const res = await request(app)
      .post('/limiters')
      .set('Authorization', `Bearer ${user.token}`)
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual(
      expect.arrayContaining(['name is required', 'limit is required', 'window is required'])
    )
  })

  it('should reject invalid window (> 86400)', async () => {
    const user = await registerUser()

    const res = await request(app)
      .post('/limiters')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'bad-window', limit: 10, window: 99999 })

    expect(res.status).toBe(400)
    expect(res.body.errors).toContain('window must be at most 86400')
  })

  it('should reject request without JWT', async () => {
    const res = await request(app)
      .post('/limiters')
      .send({ name: 'no-auth', limit: 10, window: 60 })

    expect(res.status).toBe(401)
  })

  it('should reject request with an invalid JWT', async () => {
    const res = await request(app)
      .post('/limiters')
      .set('Authorization', 'Bearer not-a-real-token')
      .send({ name: 'bad-token', limit: 10, window: 60 })

    expect(res.status).toBe(401)
  })
})

describe('GET /limiters', () => {
  it('should return only limiters belonging to the authenticated user', async () => {
    const userA = await registerUser()
    const userB = await registerUser()

    await createLimiter(userA.id, { name: 'a-limiter' })
    await createLimiter(userB.id, { name: 'b-limiter' })

    const res = await request(app)
      .get('/limiters')
      .set('Authorization', `Bearer ${userA.token}`)

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].name).toBe('a-limiter')
  })

  it('returns an empty array for a user with no limiters', async () => {
    const user = await registerUser()

    const res = await request(app)
      .get('/limiters')
      .set('Authorization', `Bearer ${user.token}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })
})

describe('DELETE /limiters/:id', () => {
  it('should delete a limiter owned by the user', async () => {
    const user = await registerUser()
    const limiter = await createLimiter(user.id)

    const res = await request(app)
      .delete(`/limiters/${limiter.id}`)
      .set('Authorization', `Bearer ${user.token}`)

    expect(res.status).toBe(200)

    const stillThere = await prisma.limiter.findUnique({ where: { id: limiter.id } })
    expect(stillThere).toBeNull()
  })

  it('should reject deleting another users limiter', async () => {
    const userA = await registerUser()
    const userB = await registerUser()
    const limiter = await createLimiter(userA.id)

    const res = await request(app)
      .delete(`/limiters/${limiter.id}`)
      .set('Authorization', `Bearer ${userB.token}`)

    expect(res.status).toBe(404)

    const stillThere = await prisma.limiter.findUnique({ where: { id: limiter.id } })
    expect(stillThere).not.toBeNull()
  })

  it('should 404 when deleting a limiter that does not exist', async () => {
    const user = await registerUser()

    const res = await request(app)
      .delete('/limiters/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${user.token}`)

    expect(res.status).toBe(404)
  })
})
