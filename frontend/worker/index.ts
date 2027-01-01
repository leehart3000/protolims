/**
 * Cloudflare Worker for the ProtoLIMS website.
 *
 * Static files (the React app) are served directly by Cloudflare, and so is the
 * home page. Requests to /api/... are passed through to the ProtoLIMS API on Cloud
 * Run, so the website and the API share one address and no CORS set-up is needed.
 *
 * Every other address with no file comes here too (except under /assets/), and is
 * given the website's page: with status 200 if the site has a page there, and 404
 * if not. So opening a page other than the home page uses one of the account's
 * 100,000 free Worker requests a day, as each API request already does. Moving
 * between pages within the site doesn't.
 *
 * To wake the API and database less often, Cloudflare may keep answers for visitors who
 * aren't signed in. A request takes one of two routes:
 *
 * - Shared (see mayUseCache): none of the visitor's headers are sent, so the API can only give
 *   the answer anyone would get. The API's Cache-Control says whether Cloudflare may keep it
 *   (only on a public, read-only site; see caching.py in the backend).
 * - Direct (everything else): the request goes as it is, and nothing is kept.
 *
 * This cache is the one behind the Worker's own fetch, so this code always runs first. It isn't
 * emptied by a deploy, so the shared route adds the Worker's version ID to the address. It
 * doesn't stop someone who asks for a different address each time.
 */

import { isPageAddress } from '../src/pageAddresses'

export const PROXY_KEY_HEADER = 'X-ProtoLIMS-Proxy-Key'

// The API's session cookie (SESSION_COOKIE in the backend).
const SESSION_COOKIE = 'protolims_session'

// PROXY_KEY is a Worker secret, so it isn't in the Env type generated from wrangler.jsonc.
// The version binding is optional here, as it may be missing where the Worker is run.
interface WorkerEnv extends Omit<Env, 'CF_VERSION_METADATA'> {
  PROXY_KEY?: string
  CF_VERSION_METADATA?: { id: string }
}

// Security headers for the API's responses (its documentation page included). The website's
// own files get the same from public/_headers, including those the Worker asks ASSETS for;
// the tests check the two match. The policy lets pages run only the site's own scripts.
export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

// The response, with the security headers added.
export function withSecurityHeaders(response: Response): Response {
  const secured = new Response(response.body, response)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    secured.headers.set(name, value)
  }
  return secured
}

export function isApiPath(pathname: string): boolean {
  return pathname.startsWith('/api/')
}

// Whether a request may be answered with what was kept for someone else. When in doubt, no:
// any Authorization header counts, and so does the session cookie's name anywhere in the
// Cookie header, whether or not either is valid.
export function mayUseCache(request: Request): boolean {
  const { pathname } = new URL(request.url)
  return (
    request.method === 'GET' &&
    pathname.startsWith('/api/v1/') &&
    !pathname.startsWith('/api/v1/auth/') &&
    !request.headers.has('Authorization') &&
    !(request.headers.get('Cookie') ?? '').includes(SESSION_COOKIE)
  )
}

// The headers the API needs from the Worker, replacing any the visitor sent.
function addProxyHeaders(headers: Headers, incoming: URL, proxyKey?: string): void {
  headers.set('X-Forwarded-Host', incoming.host)
  headers.set('X-Forwarded-Proto', incoming.protocol.replace(':', ''))
  if (proxyKey) {
    headers.set(PROXY_KEY_HEADER, proxyKey)
  }
}

// The direct route: the request as it is, with nothing kept. Without "no-store", Cloudflare
// would keep answers to addresses ending like a file's, such as a project coded "COHORT.csv".
export function proxyToApi(
  request: Request,
  apiOrigin: string,
  proxyKey?: string,
): Promise<Response> {
  const incoming = new URL(request.url)
  const target = new URL(incoming.pathname + incoming.search, apiOrigin)
  const proxied = new Request(target, request)
  addProxyHeaders(proxied.headers, incoming, proxyKey)
  // Pass redirects (such as "sign in at ORCID") back to the browser, rather than following
  // them here.
  return fetch(proxied, { redirect: 'manual', cache: 'no-store' })
}

// The shared route: a new request made from the address alone. The version ID, added after the
// visitor's own query (kept as written), means a new deploy never gets an earlier one's answers.
//
// An answer with no Cache-Control, from an older API, could be kept for up to 2 hours. That's
// accepted: it can only be an anonymous answer, and production's API is always deployed before
// its website.
async function fetchShared(
  request: Request,
  apiOrigin: string,
  versionId: string,
  proxyKey?: string,
): Promise<Response> {
  const incoming = new URL(request.url)
  const query = incoming.search ? `${incoming.search}&` : '?'
  const version = `site_version=${encodeURIComponent(versionId)}`
  const shared = new Request(new URL(incoming.pathname + query + version, apiOrigin))
  addProxyHeaders(shared.headers, incoming, proxyKey)
  // No cacheTtl: it would overrule the API's Cache-Control.
  const answer = await fetch(shared, { cf: { cacheEverything: true }, redirect: 'manual' })
  // Cloudflare has done as the API said by now. The browser is told to keep nothing, so that no
  // setting can have it show a visitor's answer again after they sign in.
  const response = new Response(answer.body, answer)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

function answerFromApi(request: Request, env: WorkerEnv): Promise<Response> {
  const versionId = env.CF_VERSION_METADATA?.id
  return versionId && mayUseCache(request)
    ? fetchShared(request, env.API_ORIGIN, versionId, env.PROXY_KEY)
    : proxyToApi(request, env.API_ORIGIN, env.PROXY_KEY)
}

// The website's page, for an address with no file of its own.
async function answerWithPage(request: Request, env: WorkerEnv): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return withSecurityHeaders(new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } }))
  }
  const url = new URL(request.url)
  // "/" rather than "/index.html", which is answered with a redirect. None of the visitor's
  // headers are sent: with If-None-Match the answer could be a 304, which would hide a 404.
  const page = await env.ASSETS.fetch(new Request(new URL('/', url), { method: request.method }))
  if (page.status !== 200 || isPageAddress(url.pathname)) {
    return page
  }
  return new Response(page.body, { status: 404, headers: page.headers })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (isApiPath(pathname)) {
      return withSecurityHeaders(await answerFromApi(request, env))
    }
    return answerWithPage(request, env)
  },
} satisfies ExportedHandler<WorkerEnv>
