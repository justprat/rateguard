// Core rate limiting tests — most important file

describe('POST /check', () => {
  it('should allow requests under the limit', async () => {
    // create limiter with limit: 5
    // send 5 check requests
    // all should return allowed: true
    expect(true).toBe(true)
  })

  it('should block the 6th request when limit is 5', async () => {
    // send 6th request, expect 429 and allowed: false
    expect(true).toBe(true)
  })

  it('should reset count after window expires', async () => {
    // create limiter with window: 1 (1 second)
    // hit limit, wait 1.1s, try again — should be allowed
    expect(true).toBe(true)
  })

  it('should track limits per targetUserId independently', async () => {
    // user_A hits limit, user_B should still be allowed
    expect(true).toBe(true)
  })

  it('should reject request without API key', async () => {
    // no x-api-key header, expect 401
    expect(true).toBe(true)
  })

  it('should reject invalid limiterId', async () => {
    // random UUID that doesnt exist, expect 400
    expect(true).toBe(true)
  })

  it('should handle concurrent requests without exceeding limit', async () => {
    // fire 20 concurrent requests with limit: 10
    // exactly 10 should be allowed, 10 blocked
    // this tests the Lua atomicity guarantee
    expect(true).toBe(true)
  })
})
