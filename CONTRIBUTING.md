# Contributing

Thanks for helping improve rawtoh.io.

## Making a change

1. Fork the repository and create a branch.
2. Run the site with `bun install` then `bun dev`, and check your change at
   <http://localhost:10002>.
3. Make sure `bun run build` passes: CI runs it on every pull request.
4. Open a pull request that says what you changed and why.

Small fixes, like a typo or a broken link, can go straight to a pull request.
For a new page or a larger rework, open an issue first so we can agree on it.

## Two languages

The site is in English (`/`) and French (`/fr/`). Every change must cover both.

- **Docs pages:** each page under `src/pages/docs/` has a French copy under
  `src/pages/fr/docs/` with the same markup. Edit both.
- **Landing and layout strings:** they live in `messages/en.json` and
  `messages/fr.json`. Add or change the key in both files. Never write a
  user-facing string directly in a component.
- **No `m.*()` call at a module's top level:** both locales are rendered from
  one evaluation of each module, so call messages inside the component.

If you do not speak French, write the English version and say so in the pull
request: a maintainer will add the translation.

## Style

- Plain, short sentences. Say what the reader can do, then how.
- Code samples must work as written.
- Keep the existing look: reuse the classes of neighbouring pages.

## License

By contributing, you agree that your contributions are licensed under the
[Apache License 2.0](LICENSE).
