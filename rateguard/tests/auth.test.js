// Auth tests
// Run with: node --experimental-vm-modules node_modules/.bin/jest

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'

// These are integration test stubs — fill in with supertest once you have
// a test DB and Redis running. Structure shows what should be tested.

describe('POST /auth/register', () => {
  it('should register a new user and return token + apiKey', async () => {
    // const res = await request(app).post('/auth/register')
    //   .send({ email: 'test@example.com', password: 'secret123' })
    // expect(res.status).toBe(201)
    // expect(res.body).toHaveProperty('token')
    // expect(res.body).toHaveProperty('apiKey')
    // expect(res.body.apiKey).toMatch(/^rg_/)
    expect(true).toBe(true) // placeholder
  })

  it('should reject duplicate email', async () => {
    // register same email twice, second should 400
    expect(true).toBe(true)
  })

  it('should reject missing email or password', async () => {
    // send empty body, expect 400 with errors array
    expect(true).toBe(true)
  })
})

describe('POST /auth/login', () => {
  it('should login and return token + apiKey', async () => {
    expect(true).toBe(true)
  })

  it('should reject wrong password', async () => {
    expect(true).toBe(true)
  })
})
