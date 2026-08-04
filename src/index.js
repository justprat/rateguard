import 'dotenv/config'
import express from 'express'
import authRoutes from './routes/auth.routes.js'
import limiterRoutes from './routes/limiter.routes.js'
import checkRoutes from './routes/check.routes.js'

const app = express()
app.use(express.json())

app.use('/auth', authRoutes)
app.use('/limiters', limiterRoutes)
app.use('/check', checkRoutes)

app.get('/health', (req, res) => res.json({ status: 'ok' }))

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`RateGuard running on port ${PORT}`))
