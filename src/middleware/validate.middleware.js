// Simple validation without zod dependency
// swap this out for zod if you want stricter types

export const validate = (schema) => (req, res, next) => {
  const errors = []

  for (const [field, rules] of Object.entries(schema)) {
    const value = req.body[field]

    if (rules.required && (value === undefined || value === null || value === '')) {
      errors.push(`${field} is required`)
      continue
    }

    if (value !== undefined) {
      if (rules.type === 'number' && typeof value !== 'number') {
        errors.push(`${field} must be a number`)
      }
      if (rules.type === 'string' && typeof value !== 'string') {
        errors.push(`${field} must be a string`)
      }
      if (rules.min && value < rules.min) {
        errors.push(`${field} must be at least ${rules.min}`)
      }
      if (rules.max && value > rules.max) {
        errors.push(`${field} must be at most ${rules.max}`)
      }
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors })
  }

  next()
}
