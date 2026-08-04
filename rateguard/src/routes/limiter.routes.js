import { Router } from 'express'
import { createLimiter, getLimiters, deleteLimiter } from '../controllers/limiter.controller.js'
import authMiddleware from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

const router = Router()
router.use(authMiddleware)

router.post('/', validate({
  name:   { required: true, type: 'string' },
  limit:  { required: true, type: 'number', min: 1, max: 100000 },
  window: { required: true, type: 'number', min: 1, max: 86400 } // max 24hr window
}), createLimiter)

router.get('/', getLimiters)
router.delete('/:id', deleteLimiter)

export default router
