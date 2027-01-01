# ProtoLIMS website

The website: React and TypeScript, built with Vite, and served by a Cloudflare
Worker (`worker/`) that also passes `/api` to the API. Managed with
[pnpm](https://pnpm.io/).

- From the repository's top folder, `just web-dev` runs it (with
  `just backend-dev` for the API), `just web-check` runs its checks and
  `just web-build` builds it.
- The API client's types are made from the backend with `just api-types`.
- A build names nobody unless `VITE_SITE` chooses a file in `src/sites/`: see
  [Running your own site](../docs/your-own-site.md).
