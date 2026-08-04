import { Router } from 'express'
import { check } from '../controllers/check.controller.js'
import apiKeyMiddleware from '../middleware/apiKey.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

const router = Router()

router.post('/', apiKeyMiddleware, validate({
  limiterId:    { required: true, type: 'string' },
  targetUserId: { required: true, type: 'string' }
}), check)

export default router
