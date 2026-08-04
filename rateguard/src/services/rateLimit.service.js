import redis from '../config/redis.js'
import prisma from '../config/prisma.js'

// Fixed window implementation — INCR + TTL on first request
// The key expires after `window` seconds and the count resets
// This is intentional: sliding window needs a sorted set per user per limiter
// which is more memory and complexity for marginal accuracy gain in most use cases
const lua = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  return count
`

export const checkLimit = async (limiterId, targetUserId) => {
  // 1. Always fetch limiter config from Postgres — no cache aside here
  // Caching configs in Redis risks serving stale limits after a user updates them
  // (eg limit 10 → 100, but Redis still serves 10 until TTL expires)
  // One extra DB read per check is cheap; silently wrong rate limits are not acceptable
  const limiter = await prisma.limiter.findUnique({ where: { id: limiterId } })
  if (!limiter) throw new Error('Limiter not found')

  const key = `${limiterId}:${targetUserId}`

  let count
  let redisDown = false

  try {
    // 2. Redis does the actual counting atomically
    count = await redis.eval(lua, 1, key, limiter.window)
  } catch (err) {
    // 3. Redis is down — fail open (allow request) and log it
    // Tradeoff: we allow requests rather than block everyone
    // AOF persistence means on restart we lose at most ~1 second of counts
    console.error('Redis unavailable, failing open:', err.message)
    redisDown = true
  }

  const allowed = redisDown ? true : count <= limiter.limit

  // log async, don't await — don't slow down the response
  prisma.log.create({
    data: { limiterId, targetUserId, allowed }
  }).catch(() => {})

  return {
    allowed,
    remaining: redisDown ? limiter.limit : Math.max(0, limiter.limit - count),
    limit: limiter.limit,
    window: limiter.window,
    ...(redisDown && { warning: 'Rate limiter degraded — Redis unavailable' })
  }
}
