# ProtoLIMS

A prototype web-based laboratory information management system (LIMS) for
multi-omics research: it records subjects, samples, assays and data files, and
where each came from.

- **Demo:** <https://protolims.org>, read-only, with openly published research
  data.
- **Companion:** [ProtoELN](https://protoeln.org).

## Status

ProtoLIMS is a prototype, and isn't ready for a real lab's records.

### Working

- Projects, studies, subjects, samples, assays and data files: browsing,
  searching, adding and editing.
- Deleting a study or project that's empty.
- Samples made from other samples, and data files made from other files.
- Data files are recorded by their location; ProtoLIMS doesn't store the files.
- Importing a study's records in one request, with a dry run first, and scripts
  that import open data from the GDC and PDC.
- Signing in with ORCID, roles on projects and studies, and site
  administrators.
- Public or private reading, and a read-only lock.
- A record of every change, and personal API tokens for scripts.
- A documented API (`/api/docs`), pages that work on phones, and a dark mode.

Linking samples to assays and data files is done through the API or an import,
not yet on the website.

### Planned, not built yet

- Linking samples and subjects across studies, and a tool to suggest links.
- Exporting records in the same shape as an import.
- Linking samples to assays by hand on the website.
- Further off: storage locations, batches and plates, consent records and
  protocols.

## Run it on your computer

You need [Docker](https://www.docker.com/), [uv](https://docs.astral.sh/uv/),
[pnpm](https://pnpm.io/), Node.js (the version in `.node-version`) and
[just](https://just.systems/).

```sh
just up
uv --directory backend sync --locked
pnpm --dir frontend install --frozen-lockfile
just migrate
```

Then, in two terminals:

```sh
PROTOLIMS_PUBLIC_READ=true just backend-dev
```

```sh
just web-dev
```

Open <http://127.0.0.1:5173>. The database starts empty, and
`PROTOLIMS_PUBLIC_READ=true` lets you look round without signing in. To add
records you need to sign in, which takes an
[ORCID sandbox](https://sandbox.orcid.org) client: put its ID and secret
(`PROTOLIMS_ORCID_CLIENT_ID` and `PROTOLIMS_ORCID_CLIENT_SECRET`) in
`backend/.env`, and your sandbox ORCID iD in `PROTOLIMS_SITE_ADMINS`.

`just check` runs every check, and `just --list` shows the other commands.

## Run your own site

See [Running your own site](docs/your-own-site.md).

## Documentation

- [Data model](docs/data-model.md)
- [Importing records](docs/importing.md)
- [The read-only lock](docs/read-only.md)
- [Database backups](docs/database-backups.md)
- [Brand](docs/brand.md)
- [Running your own site](docs/your-own-site.md)

## Licence

Copyright (C) 2026 Lee Hart

This project is licensed under the GNU Affero General Public License, version 3 only (SPDX: `AGPL-3.0-only`). See [LICENSE](LICENSE).
