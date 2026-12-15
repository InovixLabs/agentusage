# Security policy

## Reporting a vulnerability

Please **do not** open a public issue. Report it privately through GitHub: **Security → Report a vulnerability** on this repository.

Include what you found, how to reproduce it, and the impact you expect. You'll get an acknowledgement within a few days, and credit in the fix if you want it.

## Scope

- The web app and API in this repository (deployed at https://agentusage.app).
- The `agentusage-cli` npm package in `cli/`.

Out of scope: denial of service by volume, findings that need a compromised device or account, and issues in third-party services.

## Self-hosting notes

- Never set `AUTH_DEV_LOGIN` in production (it is ignored when `NODE_ENV=production`).
- `clientIp` trusts `cf-connecting-ip` / `x-forwarded-for`. Only expose the app through your proxy; if the origin is reachable directly, callers can forge those headers and evade rate limits.
- Keep MongoDB and any hosting control panel off public ports.
