// Auth tests
// Run: npm test  (requires a running test Postgres + Redis — see README "Testing")
import request from 'supertest'
import app from '../src/app.js'
import { prisma, cleanDatabase } from './helpers/db.js'
import { redis } from './helpers/redis.js'

beforeEach(async () => {
  await cleanDatabase()
})

afterAll(async () => {
  await cleanDatabase()
  await prisma.$disconnect()
  redis.disconnect()
})

describe('POST /auth/register', () => {
  it('should register a new user and return token + apiKey', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'test@example.com', password: 'secret123' })

    expect(res.status).toBe(201)
    expect(res.body).toHaveProperty('token')
    expect(res.body).toHaveProperty('apiKey')
    expect(res.body.apiKey).toMatch(/^rg_/)

    const stored = await prisma.user.findUnique({ where: { email: 'test@example.com' } })
    expect(stored).not.toBeNull()
    expect(stored.password).not.toBe('secret123') // must be hashed, not plaintext
  })

  it('should reject duplicate email', async () => {
    await request(app)
      .post('/auth/register')
      .send({ email: 'dupe@example.com', password: 'secret123' })

    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'dupe@example.com', password: 'differentpass' })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/already in use/i)

    const count = await prisma.user.count({ where: { email: 'dupe@example.com' } })
    expect(count).toBe(1)
  })

  it('should reject missing email or password', async () => {
    const res = await request(app).post('/auth/register').send({})

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual(
      expect.arrayContaining(['email is required', 'password is required'])
    )
  })
})

describe('POST /auth/login', () => {
  it('should login and return token + apiKey', async () => {
    await request(app)
      .post('/auth/register')
      .send({ email: 'login@example.com', password: 'secret123' })

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@example.com', password: 'secret123' })

    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('token')
    expect(res.body).toHaveProperty('apiKey')
  })

  it('should reject wrong password', async () => {
    await request(app)
      .post('/auth/register')
      .send({ email: 'wrongpw@example.com', password: 'secret123' })

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'wrongpw@example.com', password: 'notthepassword' })

    expect(res.status).toBe(401)
    expect(res.body.error).toMatch(/invalid credentials/i)
  })

  it('should reject login for an email that was never registered', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'ghost@example.com', password: 'whatever123' })

    expect(res.status).toBe(401)
  })
})
