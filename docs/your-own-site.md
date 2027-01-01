# Running your own site

ProtoLIMS is software for labs to run themselves. This guide covers what makes a
site yours: its details, its privacy notice, and the files that still name
protolims.org.

ProtoLIMS is a prototype, and isn't ready for a real lab's records.

## Your site's details

The website's About and Privacy pages say who runs the site, how to contact
them, and where it's hosted. Those come from one file per site, in
`frontend/src/sites/`.

1. Copy `frontend/src/sites/template.ts` to a name of your own there, such as
   `lims.example.org.ts` (letters, numbers, dots and hyphens).
2. Fill in every field; each has a comment saying what goes there. Where "none"
   is a real answer (no research data to describe, say), use `null`.
   `protolims.org.ts` shows a filled-in one.
3. Build the website with `VITE_SITE` set to the file's name, without `.ts`:

   ```sh
   VITE_SITE=lims.example.org just web-build
   ```

The build stops, and says why, if there's no such file or a field is blank.

Without `VITE_SITE`, the website names nobody: the About page says that the
people who run it haven't said who they are, and the Privacy page that there's
no notice yet.

The details show only at the addresses in your file (and on `localhost` and
`127.0.0.1`), so that a copy of your build served somewhere else doesn't name
you.

## Read the privacy notice first

**Read the whole privacy notice before publishing it.** It was written for
protolims.org, under UK law, and it makes promises: requests answered within a
month, complaints acknowledged within 30 days, and a lawful basis of legitimate
interests. If any of it isn't true of your site, change the page
(`frontend/src/pages/PrivacyPage.tsx`).

It also describes what the software and its hosting do, such as the cookies, how
long records of signing in are kept, and that Cloudflare may keep copies of
public pages' data. Check those too if you host it differently. `sessionDays` in
your file must match the API's `PROTOLIMS_SESSION_DAYS`.

## Other files that name protolims.org

These have protolims.org's own addresses, Google Cloud project, accounts or
storage written into them. Change them, or leave out the ones you don't use.

| File | What's particular to protolims.org |
| --- | --- |
| `frontend/wrangler.jsonc` | Worker names, addresses (`routes`) and the API's Cloud Run addresses (`API_ORIGIN`) |
| `frontend/worker-configuration.d.ts` | Made from `wrangler.jsonc`: remake it with `pnpm --dir frontend cf-typegen` |
| `.github/workflows/frontend.yml` | `VITE_SITE`, the check for its preview picture, and the staging address tested |
| `.github/workflows/backend.yml` | Google Cloud project and accounts, ORCID client ID, site administrator and staging address |
| `.github/workflows/deploy-production.yml` | The same for production, with `VITE_SITE` and the preview picture check |
| `.github/workflows/database-backup.yml` | Google Cloud project, account and backup bucket |
| `backend/scripts/import_gdc.py` | The addresses the import scripts send to, their secrets and the Google Cloud project (`import_pdc.py` uses these too) |
| `justfile` | The Google Cloud project in `release` |
| `docs/importing.md`, `docs/read-only.md`, `docs/database-backups.md` | Addresses, project and bucket names in the commands |
| `frontend/public/robots.txt` | Its rules suit a public, read-only site with many records |

The workflows also expect secrets and environments set up in GitHub, and
secrets in Google Cloud's Secret Manager.

## Who can read it

A new site starts private (`PROTOLIMS_PUBLIC_READ` is off): only people who have
signed in with ORCID and been given a role can see its records. The first people
to give roles are the site administrators, set with `PROTOLIMS_SITE_ADMINS`.
protolims.org's deploys turn public reading on, so take that setting out of the
workflows if your site should stay private.

## Your changes to the software

If you change ProtoLIMS and let others use your site, the
[licence](../LICENSE) asks you to offer them your source code. Put its address
in `sourceUrl` in your site's file.
