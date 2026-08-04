import { Router } from 'express'
import { register, login } from '../controllers/auth.controller.js'
import { validate } from '../middleware/validate.middleware.js'

const router = Router()

const authSchema = {
  email:    { required: true, type: 'string' },
  password: { required: true, type: 'string' }
}

router.post('/register', validate(authSchema), register)
router.post('/login',    validate(authSchema), login)

export default router
