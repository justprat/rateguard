import prisma from '../../src/config/prisma.js'

// Delete in FK-safe order: Log -> Limiter -> User
export const cleanDatabase = async () => {
  await prisma.log.deleteMany()
  await prisma.limiter.deleteMany()
  await prisma.user.deleteMany()
}

export { prisma }
