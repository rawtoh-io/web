# rawtoh.io

The landing page and documentation of [Rawtoh](https://www.rawtoh.io), served at
[www.rawtoh.io](https://www.rawtoh.io). Rawtoh is an event-driven automation
platform: modules connect to it, emit events, and trigger automations in real
time.

Found a typo, an unclear page or a missing guide? Contributions are welcome:
see [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it

You need [Bun](https://bun.sh).

```sh
bun install
bun dev      # http://localhost:10002
bun run build # static site in dist/
```

## Layout

| Path                    | What                                                    |
| ----------------------- | ------------------------------------------------------- |
| `src/pages/index.astro` | Landing page (`src/components/Landing.tsx`)             |
| `src/pages/docs/`       | Documentation, in English                               |
| `src/pages/fr/`         | French pages: same markup as the English ones           |
| `messages/`             | Landing and layout strings, `en.json` and `fr.json`     |
| `public/`               | Static files: favicon, `robots.txt`, `llms.txt`, images |
| `nginx/`                | Production web server config                            |
| `deploy/`               | Kubernetes manifests and the post-deploy check          |

Built with [Astro](https://astro.build), React, Tailwind CSS and
[Paraglide](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) for
translations.

## Related repositories

- [rawtoh-io/modules](https://github.com/rawtoh-io/modules): the first-party
  modules (Twitch, OBS, Discord, cron, board, X) and the module SDKs.

## License

[Apache License 2.0](LICENSE).
