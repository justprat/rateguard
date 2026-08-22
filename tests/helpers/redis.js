import redis from '../../src/config/redis.js'

export const flushRedis = async () => {
  await redis.flushdb()
}

export { redis }
