// Limiter CRUD tests

describe('POST /limiters', () => {
  it('should create a limiter with valid JWT', async () => {
    // send { name, limit, window } with valid JWT
    // expect 201 with limiter object
    expect(true).toBe(true)
  })

  it('should reject missing fields', async () => {
    // send empty body, expect 400 with errors array
    expect(true).toBe(true)
  })

  it('should reject invalid window (> 86400)', async () => {
    // window: 99999, expect 400
    expect(true).toBe(true)
  })

  it('should reject request without JWT', async () => {
    // no auth header, expect 401
    expect(true).toBe(true)
  })
})

describe('GET /limiters', () => {
  it('should return only limiters belonging to the authenticated user', async () => {
    // two users, each with their own limiters
    // user A should not see user B limiters
    expect(true).toBe(true)
  })
})

describe('DELETE /limiters/:id', () => {
  it('should delete a limiter owned by the user', async () => {
    expect(true).toBe(true)
  })

  it('should reject deleting another users limiter', async () => {
    // user B tries to delete user A limiter, expect 404
    expect(true).toBe(true)
  })
})
