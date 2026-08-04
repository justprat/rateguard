import prisma from '../config/prisma.js'

export const createLimiter = async (userId, name, limit, window) => {
  return prisma.limiter.create({
    data: { userId, name, limit, window }
  })
}

export const getLimiters = async (userId) => {
  return prisma.limiter.findMany({ where: { userId } })
}

export const deleteLimiter = async (userId, limiterId) => {
  const limiter = await prisma.limiter.findUnique({ where: { id: limiterId } })
  if (!limiter || limiter.userId !== userId) throw new Error('Not found')
  return prisma.limiter.delete({ where: { id: limiterId } })
}
