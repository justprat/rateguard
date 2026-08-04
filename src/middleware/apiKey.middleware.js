import prisma from '../config/prisma.js'

const apiKeyMiddleware = async (req, res, next) => {
  const apiKey = req.headers['x-api-key']
  if (!apiKey) return res.status(401).json({ error: 'API key required' })

  const user = await prisma.user.findUnique({ where: { apiKey } })
  if (!user) return res.status(401).json({ error: 'Invalid API key' })

  req.user = user
  next()
}

export default apiKeyMiddleware
