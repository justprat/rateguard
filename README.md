# RateGuard

Plug-and-play rate limiting as a service. Define limits, get an API key, protect any endpoint.

## How it works

1. Register and get your API key
2. Create a limiter (define a name, limit, and window)
3. Call `/check` from your backend before processing requests

## API

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /auth/register | Register, get JWT + API key |
| POST | /auth/login | Login, get JWT + API key |

### Limiters (JWT required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /limiters | Create a limiter |
| GET | /limiters | List your limiters |
| DELETE | /limiters/:id | Delete a limiter |

### Check (API key required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /check | Check if request is allowed |

## Example flow

```bash
# 1. Register
POST /auth/register
{ "email": "dev@example.com", "password": "secret" }
→ { "token": "jwt...", "apiKey": "rg_abc123..." }

# 2. Create a limiter
POST /limiters
Headers: Authorization: Bearer <jwt>
{ "name": "task-creation", "limit": 10, "window": 60 }
→ { "id": "limiter_xyz", "name": "task-creation", "limit": 10, "window": 60 }

# 3. Check from your app
POST /check
Headers: x-api-key: rg_abc123...
{ "limiterId": "limiter_xyz", "targetUserId": "user_456" }
→ 200: { "allowed": true, "remaining": 9, "limit": 10, "window": 60 }
→ 429: { "allowed": false, "remaining": 0, "limit": 10, "window": 60 }
```

## Tech stack
- Node.js + Express
- PostgreSQL + Prisma
- Redis (atomic Lua scripts for race-condition-free counting)
- JWT authentication + API key auth

## Setup

```bash
npm install
cp .env.example .env
# fill in your DATABASE_URL and REDIS_URL
npx prisma migrate dev
npm run dev
```

## Architecture

```
Request → API Key Middleware → Check Controller
                                     ↓
                              Limiter Config (Postgres)
                                     ↓
                              Redis Lua Script (atomic INCR + TTL)
                                     ↓
                              allowed / 429
```

## Architecture decisions & tradeoffs

### Why Postgres before Redis on every /check?
Postgres validates the limiter exists and is owned by the calling user. Redis only stores counts — it has no knowledge of what a limiterId means or who owns it. Skipping this check would let anyone increment arbitrary Redis keys by guessing IDs.

**Tradeoff:** One extra Postgres read per check request. Acceptable since limiter configs change rarely and can be cached later if needed.

### What happens if Redis goes down?
RateGuard **fails open** — requests are allowed through rather than blocking everyone.

**Why fail open and not fail closed?**
- Fail closed means your users can't use your product at all when Redis restarts
- Fail open means you temporarily lose rate limiting, not your entire service
- For most use cases (task creation, API calls) a brief window of no limiting is better than a full outage

**Response when Redis is down:**
```json
{
  "allowed": true,
  "warning": "Rate limiter degraded — Redis unavailable"
}
```
Your app can choose to log this warning or alert on it.

### Redis persistence — AOF
Enable AOF (Append Only File) in your Redis config:
```
appendonly yes
appendfsync everysec
```
This flushes writes to disk every second. On restart, Redis replays the log and recovers state. **Worst case data loss: ~1 second of counts.** Practically this means after a crash you might allow a few extra requests in the current window — not a security disaster for most use cases.

Without AOF, Redis restarts with empty state and all counters reset to 0.

### Why not use Postgres for counting instead of Redis?
Postgres writes go to disk — milliseconds per operation. Redis writes go to RAM — microseconds. Under load (say 1000 req/sec), Postgres becomes a bottleneck before Redis even breaks a sweat. Also Redis `INCR` is atomic by default, eliminating race conditions without explicit transactions.

### Indexes
- `User.apiKey` — every /check request looks up by API key, must be fast
- `Limiter.userId` — every GET /limiters filters by userId
- `Log.limiterId` — log queries always filter by limiter
- `Log.(limiterId, timestamp)` — range queries like "show me logs from last 24hr"

### Fixed window vs sliding window — which did we use and why?

**Fixed window** resets the counter at a fixed interval:
```
Window: 0s ──────────────── 60s | 0s ──────────────── 60s
                 count: 10              count resets
```

**The boundary abuse problem:**
```
59s → send 10 requests  (uses window 1)
61s → send 10 requests  (window 2 just reset)
→ 20 requests in 2 seconds, limit of 10 is meaningless
```

**Sliding window** looks back N seconds from *right now* on every request. No fixed reset point, no boundary abuse.

**What RateGuard uses: fixed window.**

The Lua `INCR + TTL` approach resets when the Redis key expires — that's fixed window. Sliding window requires storing timestamps of every request in a Redis sorted set and counting how many fall within the last N seconds. More accurate, more memory, more complexity.

Fixed window is faster, simpler, and good enough for the vast majority of real use cases. The boundary abuse edge case rarely matters in practice — a user sending 20 requests in 2 seconds instead of 10 is not a meaningful security difference for most applications.

If you need sliding window precision (financial APIs, OTP endpoints), swap the Lua script for a sorted set approach.

---

### Why not cache limiter configs in Redis? (cache aside)

Cache aside pattern:
```
Check Redis cache → hit? return config
                  → miss? fetch Postgres → store in Redis → return config
```

Limiter configs rarely change, so cache aside would reduce Postgres reads on every `/check`. The problem is **cache invalidation**.

User updates their limiter from limit 10 → limit 100. Postgres is updated. But Redis is still serving the old config until TTL expires. Their rate limiting is silently wrong — users getting blocked when they shouldn't be, or allowed through when they shouldn't be.

**For rate limiting specifically, stale config is dangerous.** There's no obvious error, no exception thrown — just wrong behaviour.

**The tradeoff:**
- Cache aside → faster, but silent stale config bugs
- Always read Postgres → one extra DB read per request, but always correct

One Postgres read per `/check` is cheap. Correctness matters more than saving a single DB round trip.

**If you wanted caching later**, the safe approach is **write-through** — update Postgres and Redis simultaneously on every config change, never let them drift. But that's added complexity with no real need at this scale.

## Testing

Tests run against **real Postgres and Redis instances** — the whole point of the concurrent test in `rateLimit.test.js` is proving the Lua `INCR`+`EXPIRE` script is actually atomic under real concurrent load, which a mocked Redis client can't verify.

### One-time setup

```bash
npm install
cp .env.test.example .env.test   # defaults already point at the docker-compose test services
npm run test:db:up               # starts throwaway Postgres (5433) + Redis (6380)
```

### Run the tests

```bash
npm test
```

This pushes `schema.prisma` to the test DB (`pretest` script) and runs Jest in-band — the suite shares one DB/Redis instance and truncates/flushes between tests, so it can't run across parallel workers.

Tear the test services down when you're done:

```bash
npm run test:db:down
```

### What's covered

**auth.test.js** — real HTTP requests via `supertest` against the Express app (`src/app.js`):
- Register → 201 with `token` + `apiKey` (and confirms the password is actually hashed in the DB, not stored plaintext)
- Duplicate email rejected, missing fields rejected
- Login success/failure, including a non-existent email

**limiter.test.js**:
- Create limiter with valid JWT, validation errors, `window > 86400` rejected
- Missing/invalid JWT rejected
- `GET /limiters` only returns the authenticated user's own limiters
- `DELETE /limiters/:id` — ownership enforced (user B can't delete user A's limiter), 404 on unknown id

**rateLimit.test.js** — the important ones:
- Requests under the limit → `allowed: true`
- Request over the limit → `429`, `allowed: false`
- Counter resets after the window expires (waits out a real 1s window)
- Different `targetUserId`s tracked independently
- Missing API key / unknown `limiterId` rejected
- **Concurrent requests don't exceed the limit** — fires 20 simultaneous `/check` calls at a limiter capped at 10 and asserts exactly 10 are allowed. This is the test that actually proves the Lua script's atomicity, not a mock standing in for Redis.

### CI

In CI, replace `npm run test:db:up` with Postgres + Redis service containers (`postgres:16-alpine` on port 5433, `redis:7-alpine` on port 6380, matching `.env.test.example`), then run `npm test` as usual.

## License

MIT — see LICENSE file.
