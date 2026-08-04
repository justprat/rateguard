import * as limiterService from '../services/limiter.service.js'

export const createLimiter = async (req, res) => {
  try {
    const { name, limit, window } = req.body
    if (!name || !limit || !window) return res.status(400).json({ error: 'name, limit, window required' })
    const limiter = await limiterService.createLimiter(req.user.id, name, limit, window)
    res.status(201).json(limiter)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
}

export const getLimiters = async (req, res) => {
  try {
    const limiters = await limiterService.getLimiters(req.user.id)
    res.json(limiters)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

export const deleteLimiter = async (req, res) => {
  try {
    await limiterService.deleteLimiter(req.user.id, req.params.id)
    res.json({ message: 'Deleted' })
  } catch (err) {
    res.status(404).json({ error: err.message })
  }
}
