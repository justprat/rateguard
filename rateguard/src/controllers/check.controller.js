import { checkLimit } from '../services/rateLimit.service.js'

export const check = async (req, res) => {
  try {
    const { limiterId, targetUserId } = req.body
    if (!limiterId || !targetUserId) return res.status(400).json({ error: 'limiterId and targetUserId required' })
    const result = await checkLimit(limiterId, targetUserId)
    res.status(result.allowed ? 200 : 429).json(result)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
}
