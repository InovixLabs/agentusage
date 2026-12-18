# Contributing

Thanks for helping. Anyone can open an issue or a pull request.

## Before you start

- Read [`docs/PRODUCT.md`](docs/PRODUCT.md): it describes every feature, the API, the data model, the trust rules and the design tokens, and why things are the way they are. Update it when you change behaviour.
- For anything bigger than a small fix, open an issue first so we can agree on the approach.

## Set up

Follow **Run it locally** in the [README](README.md) (Node.js 22.13+, Docker for MongoDB, `AUTH_DEV_LOGIN=1` to sign in without Google).

## Make a change

1. Fork the repo and branch from `main`.
2. Keep the change focused. Follow the existing patterns: API routes go in the `routes` arrays in `lib/` (no new route files), shared logic stays framework-free, colours and type come from the design tokens in `app/globals.css`.
3. The CLI (`cli/`) has **zero dependencies** and must stay that way. It reports token counts only, never prompts, code, paths or credentials.
4. Run the checks CI runs:
   ```sh
   npm run typecheck
   npm test
   npm run build
   ```
5. Open a pull request against `main` and fill in the template. `main` is protected: every change is reviewed by a maintainer before it merges, and merging deploys the live site.

## Add a profession

Professions (the icon next to each name on the leaderboard) live in one file, [`lib/professions.ts`](lib/professions.ts). Add one line with a key, a label, search words and a 16×16 icon path; the comment at the top explains each part and `npm test` checks the format. Keys are stored in profiles, so don't rename existing ones.

## Security issues

Please don't open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md).

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
