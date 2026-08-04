import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import prisma from '../config/prisma.js'

const generateApiKey = async () => {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let key, exists

  do {
    const bytes = crypto.randomBytes(32)
    key = 'rg_'
    for (const byte of bytes) key += chars[byte % 62]
    exists = await prisma.user.findUnique({ where: { apiKey: key } })
  } while (exists)

  return key
}

export const register = async (email, password) => {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw new Error('Email already in use')

  const hashed = await bcrypt.hash(password, 10)
  const apiKey = await generateApiKey()

  const user = await prisma.user.create({
    data: { email, password: hashed, apiKey }
  })

  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })
  return { token, apiKey: user.apiKey }
}

export const login = async (email, password) => {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) throw new Error('Invalid credentials')

  const valid = await bcrypt.compare(password, user.password)
  if (!valid) throw new Error('Invalid credentials')

  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })
  return { token, apiKey: user.apiKey }
}
