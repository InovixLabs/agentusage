# Agent Usage

Show what you build with AI: a public profile with your projects and writing (`agentusage.app/u/{handle}`), a Medium-style Community for posts, comments and upvotes, and a public leaderboard of AI coding-agent token usage by country, tool and model. Built from the **Agent Usage Portal** and **Agent Usage Identity Platform** design canvases.

**Product source of truth** — every feature, how it works, the design system and the decisions behind them: [`docs/PRODUCT.md`](docs/PRODUCT.md).

There are two sides:

| Who | Runs | Needs |
|---|---|---|
| **You, the SaaS owner** | This Next.js app: dashboard, API and sign-in, backed by MongoDB | Hosting, a MongoDB database, a Google OAuth client |
| **Everyone else** | `npx agentusage-cli login` (the CLI in `cli/`) | Node.js 22.13+. Nothing to host, no database, no config |

## Layout

| Folder | What it is |
|---|---|
| `app/` | Next.js routes: `/`, `/community` (feed, `/community/p/{id}/{slug}` posts), `/write`, `/u/{handle}` (profiles), `/dashboard/*` (writing, profile and projects, usage and devices, privacy), `/notifications`, `/leaderboard`, `/onboarding`, `/connect`, `/signin`, `/cli` (approve a CLI login), `/guidelines`, and the API under `/api/*` |
| `components/` | The screens, ported from the design canvas |
| `lib/` | `server.ts` (API dispatcher and usage endpoints), `community-api.ts` (handles, projects, images, posts, comments, votes, notifications, reports), `richtext.ts` (safe post rendering), `db.ts` (MongoDB collections), `auth.ts` (Better Auth), `trust.ts` (plausibility rules and account verification), `data.ts` (leaderboard logic shared by server and UI) |
| `cli/` | The npm package `agentusage-cli`, command `agentusage`. See [cli/README.md](cli/README.md) |

## Run it locally

Requires Node.js 22.13+ and Docker.

```sh
# MongoDB as a single-node replica set (Better Auth uses transactions, like Atlas)
docker run -d --name agentusage-mongo -p 27018:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec agentusage-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'

npm install
cp .env.example .env.local   # then set MONGODB_URI=mongodb://localhost:27018/?directConnection=true,
                             # BETTER_AUTH_URL=http://localhost:5199, AUTH_DEV_LOGIN=1 and a BETTER_AUTH_SECRET
npm run dev                  # http://localhost:5199
```

With `AUTH_DEV_LOGIN=1` the sign-in page offers email and password, so you can test without Google. Point the CLI at your local copy:

```sh
cd cli && node bin.js login --server http://localhost:5199
```

## Deploy

1. **MongoDB:** create a cluster (MongoDB Atlas works out of the box, since it is already a replica set) and copy its connection string.
2. **Google sign-in:** in Google Cloud Console create an OAuth client (type *Web application*) with redirect URI `https://<your-domain>/api/auth/callback/google`.
3. **Environment:** set the variables from [.env.example](.env.example): `MONGODB_URI`, `MONGODB_DB`, `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL` (your public URL), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Never set `AUTH_DEV_LOGIN` in production.
4. **Host it:**
   - **Vercel:** import the repo; it detects Next.js. Add the env vars and your domain.
   - **Anywhere with Docker** (AWS, GCP, a VPS): `docker build -t agentusage . && docker run -p 5199:5199 --env-file .env.production agentusage`, behind HTTPS.
5. **Point the CLI at it:** set `DEFAULT_SERVER` in `cli/bin.js` to your public URL, bump `version` in `cli/package.json`, and publish (`cd cli && npm publish`). From then on, users never type a server address.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Next.js dev server on :5199 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | TypeScript across the app |
| `npm test` | Leaderboard logic, trust rules and verifiers, log collectors, auto-sync scheduler files |
| `npm run cli:install` | Pack `cli/` and install that build globally |

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `MONGODB_URI` | local `:27018` | MongoDB connection string |
| `MONGODB_DB` | `agentusage` | Database name |
| `BETTER_AUTH_SECRET` | — | Session signing secret (required in production) |
| `BETTER_AUTH_URL` | — | Public URL of the site; also used in CLI login links |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Google sign-in |
| `AUTH_DEV_LOGIN` | off | `1` enables email + password sign-in. Local testing only |
| `SAMPLE_DATA` | on in dev, off in prod | `1` / `0` shows or hides the 12 demo developers |
| `PROBATION_DAYS` | `7` | Days an unverified new account waits before it's ranked |
| `DAILY_FLAG_TOKENS` | `3e9` | A user's day above this is flagged for review |
| `MAX_RECORD_TOKENS` | `10e9` | One tool+model+day record above this is rejected |
| `CODEX_MAX_AGE_DAYS` | `30` | Oldest Codex ID token accepted for verification |
| `MAX_CONTEXT_TOKENS` / `MAX_OUTPUT_TOKENS` | `2e6` / `2e5` | Largest plausible single request / response |
| `DAILY_REQUEST_FLAG` | `20000` | Requests per user per day above this are flagged |
| `LIVE_WINDOW_HOURS` | `36` | How soon after a day ends its first upload must arrive to count as live |
| `MAX_DEVICES` | `5` | Active devices per account |
| `RATIO_MIN_PEERS` / `RATIO_OUTLIER_FACTOR` | `10` / `3` | Claude tokens-per-percent outlier check |
| `MIN_CLIENT_VERSION` | unset | CLIs older than this get HTTP 426 and an update command |
| `ADMIN_TOKEN` | — | Enables the admin review endpoints |

## How the CLI signs in

`agentusage login` uses the device authorization pattern:

1. The CLI calls `POST /api/cli/start` and gets a short code plus a secret it keeps to itself.
2. It opens `/cli?code=…`. The person signs in with Google, finishes their profile if new, checks the code and clicks **Approve**.
3. The CLI, polling `POST /api/cli/poll`, receives its device credential exactly once. Codes expire after 10 minutes (MongoDB TTL index).

## Trust model

Usage is self-reported: the numbers come from logs on each person's own machine. The server makes cheating hard and visible, not impossible.

- **Rejected on upload:** future dates, dates before 2023, impossible records, self-reported Cursor usage, and records that break physics: a single request over `MAX_CONTEXT_TOKENS` or a response over `MAX_OUTPUT_TOKENS`, or a day's tokens that can't fit in its reported requests.
- **Flagged for review (not ranked):**
  - `daily-cap` / `request-rate`: days above `DAILY_FLAG_TOKENS` or `DAILY_REQUEST_FLAG`.
  - `history-rewrite`: a past day whose `digest` changed after it was synced (edited logs). Old clients fall back to "grew more than 25%".
  - `shared-logs`: request fingerprints already uploaded by another account (copied logs). The same fingerprints from another of the user's own devices are counted once instead.
  - `modified-client`: the CLI's self-reported file hash doesn't match the same version on npm. A tripwire only; a determined cheater can fake it.
  - `usage-ratio`: at `verify claude`, reported Claude tokens per 1% of the weekly limit over 3× the median of at least 10 verified users on the same plan.
- **Live vs. backfill:** a day first uploaded within `LIVE_WINDOW_HOURS` of its end, with request-level evidence, is *live*. Everything else is self-reported history. Rows show "% live", and the leaderboard can be filtered to verified accounts or live-tracked usage.
- **Limits:** at most `MAX_DEVICES` active devices per account. Setting `MIN_CLIENT_VERSION` makes older CLIs get HTTP 426 with an update command.

What this can't stop: someone fabricating realistic logs in real time, under every physical limit. Their fake usage is capped at what a heavy real user could produce, and only provider cross-checks (Claude's weekly limit, Cursor's API) can expose it.
- **New accounts** show as "New" and aren't ranked for `PROBATION_DAYS`, unless they verify an account.
- **Verified accounts** (`agentusage verify`): Codex is checked with OpenAI's signature on its ID token. Claude and Cursor take one call to the provider, after which the login token is discarded. Each provider account can verify one profile. Cursor usage comes only from Cursor's own API.

Verification proves who someone is and their plan, not their Claude Code or Codex token counts. The Claude and Cursor endpoints are the undocumented ones [CodexBar](https://github.com/steipete/CodexBar) uses and may change. Tell users that `verify claude` / `verify cursor` pass their login token through your server once, and check Anthropic's and Cursor's terms.

Review queue (requires `ADMIN_TOKEN`):

```sh
curl -H "authorization: Bearer $ADMIN_TOKEN" https://<your-domain>/api/admin/flagged
curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" https://<your-domain>/api/admin/users/<id>/clear-flags
```

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| * | `/api/auth/*` | — | Better Auth (Google, and dev email sign-in) |
| GET / PATCH | `/api/me` | session | Profile, devices, ranking status |
| GET | `/api/me/stats` | session | Totals, ranks, daily chart, models, coverage |
| POST | `/api/me/delete-usage` | session | Delete all usage and disconnect devices |
| POST | `/api/devices/:id/disconnect` | session | Revoke a device |
| POST | `/api/cli/start` | — | Begin a CLI login |
| POST | `/api/cli/poll` | device code | CLI waits for approval, then receives its credential |
| GET | `/api/cli/lookup` | session | Which device is asking (approval page) |
| POST | `/api/cli/approve` | session | Approve or deny a CLI login |
| POST | `/api/ingest` | device | Upload daily records; returns rejected and flagged items |
| POST | `/api/verify/:claude\|codex\|cursor` | device | Verify an account |
| POST | `/api/unpair` | device | CLI signs itself out |
| GET | `/api/leaderboard` | optional | `period`, `country`, `provider`, `model`, `verified=1` |

## Before going big

- Add rate limiting on `/api/cli/start` and `/api/ingest` (for example in your host's firewall).
- The leaderboard aggregates raw daily records on each request. Add a pre-rolled summary collection once it gets slow.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md); report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
