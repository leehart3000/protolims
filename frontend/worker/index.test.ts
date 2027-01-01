// @vitest-environment node
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import headersFile from '../public/_headers?raw'
import wranglerFile from '../wrangler.jsonc?raw'
import worker, { isApiPath, mayUseCache, PROXY_KEY_HEADER, SECURITY_HEADERS } from './index'

const API_ORIGIN = 'https://api.example.run.app'
const SITE = 'https://protolims.org'
const VERSION = { CF_VERSION_METADATA: { id: 'v1' } }

type Init = RequestInit & { cf?: Record<string, unknown> }

function makeEnv(extra: Record<string, unknown> = VERSION) {
  const assetsFetch = vi.fn(() => Promise.resolve(new Response('app')))
  const env = { API_ORIGIN, ASSETS: { fetch: assetsFetch }, ...extra } as unknown as Env
  return { env, assetsFetch }
}

function stubApi(answer: () => Response = () => new Response('api')) {
  const api = vi.fn<(request: Request, init?: Init) => Promise<Response>>(() =>
    Promise.resolve(answer()),
  )
  vi.stubGlobal('fetch', api)
  return api
}

// Sends one request through the Worker, and says what reached the API and what came back.
async function send(
  path: string,
  init?: RequestInit,
  { env = makeEnv().env, answer }: { env?: Env; answer?: () => Response } = {},
) {
  const api = stubApi(answer)
  // What Cloudflare adds to a request (its cf) isn't used, so a plain one will do.
  const request = new Request(SITE + path, init) as Parameters<typeof worker.fetch>[0]
  const response = await worker.fetch(request, env)
  expect(api).toHaveBeenCalledOnce()
  const [sent, options] = api.mock.calls[0]
  return { response, sent, options }
}

const isShared = (options?: Init) => options?.cf?.cacheEverything === true

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isApiPath', () => {
  it.each([
    ['/api', false],
    ['/api/v1/projects', true],
    ['/apis', false],
    ['/projects', false],
    ['/', false],
  ])('%s is an API path: %s', (path, expected) => {
    expect(isApiPath(path)).toBe(expected)
  })
})

describe('which route a request takes', () => {
  it.each<[string, string, Record<string, string>]>([
    ['a list', '/api/v1/projects', {}],
    ['a record', '/api/v1/projects/P1/studies/S1', {}],
    ['other cookies', '/api/v1/projects', { Cookie: 'theme=dark' }],
  ])('shares answers for %s', async (_, path, headers) => {
    const { options } = await send(path, { headers })

    expect(isShared(options)).toBe(true)
  })

  it.each<[string, string, RequestInit]>([
    ['a session cookie', '/api/v1/projects', { headers: { Cookie: 'protolims_session=abc' } }],
    [
      'a session cookie among others',
      '/api/v1/projects',
      { headers: { Cookie: 'theme=dark; protolims_session=' } },
    ],
    ['an API token', '/api/v1/projects', { headers: { Authorization: 'Bearer plt_abc' } }],
    ['an empty Authorization', '/api/v1/projects', { headers: { Authorization: '' } }],
    ['asking who is signed in', '/api/v1/auth/me', {}],
    ['signing in', '/api/v1/auth/orcid/callback?code=x', {}],
    ['HEAD', '/api/v1/projects', { method: 'HEAD' }],
    ['POST', '/api/v1/projects', { method: 'POST' }],
    ['PATCH', '/api/v1/projects/P1', { method: 'PATCH' }],
    ['PUT', '/api/v1/projects/P1/members/x', { method: 'PUT' }],
    ['DELETE', '/api/v1/projects/P1', { method: 'DELETE' }],
    ['OPTIONS', '/api/v1/projects', { method: 'OPTIONS' }],
    ["the API's documentation", '/api/docs', {}],
    ["the API's description", '/api/openapi.json', {}],
  ])('goes direct, keeping nothing, for %s', async (_, path, init) => {
    const { sent, options } = await send(path, init)

    expect(options).toEqual({ redirect: 'manual', cache: 'no-store' })
    expect(sent.url).toBe(API_ORIGIN + path)
    expect(mayUseCache(new Request(SITE + path, init))).toBe(false)
  })

  it.each([{}, { CF_VERSION_METADATA: { id: '' } }])(
    'goes direct when there is no version ID (%o)',
    async (extra) => {
      const { options } = await send('/api/v1/projects', {}, { env: makeEnv(extra).env })

      expect(options?.cache).toBe('no-store')
      expect(isShared(options)).toBe(false)
    },
  )

  it('serves other requests from the static assets', async () => {
    const { env, assetsFetch } = makeEnv()

    const response = await worker.fetch(new Request(`${SITE}/projects`), env)

    expect(await response.text()).toBe('app')
    expect(assetsFetch).toHaveBeenCalledOnce()
  })
})

describe('the shared route', () => {
  it("sends none of the visitor's headers", async () => {
    const { sent } = await send(
      '/api/v1/projects',
      {
        headers: {
          Cookie: 'theme=dark',
          'User-Agent': 'x',
          'Accept-Language': 'en',
          'If-None-Match': '"a"',
          [PROXY_KEY_HEADER]: 'forged',
          'X-Forwarded-Host': 'elsewhere.example',
        },
      },
      { env: makeEnv({ ...VERSION, PROXY_KEY: 'secret' }).env },
    )

    expect(Object.fromEntries(sent.headers)).toEqual({
      'x-forwarded-host': 'protolims.org',
      'x-forwarded-proto': 'https',
      [PROXY_KEY_HEADER.toLowerCase()]: 'secret',
    })
    expect(sent.method).toBe('GET')
  })

  it.each([
    ['', '?site_version=v1'],
    ['?limit=5', '?limit=5&site_version=v1'],
    [
      '?q=a%20b+c%2F&sort=-code&sort=name&x',
      '?q=a%20b+c%2F&sort=-code&sort=name&x&site_version=v1',
    ],
    ['?site_version=old', '?site_version=old&site_version=v1'],
  ])("adds the version ID after the visitor's own query %j", async (query, expected) => {
    const { sent } = await send(`/api/v1/projects${query}`)

    expect(sent.url).toBe(`${API_ORIGIN}/api/v1/projects${expected}`)
  })

  it('asks Cloudflare to keep the answer as the API says, and no longer', async () => {
    const { options } = await send('/api/v1/projects')

    expect(options).toEqual({ cf: { cacheEverything: true }, redirect: 'manual' })
  })

  it('tells the browser to keep nothing', async () => {
    const { response } = await send('/api/v1/projects', undefined, {
      answer: () =>
        new Response('api', {
          headers: {
            'Cache-Control': 'public, max-age=0, s-maxage=3600',
            'Content-Type': 'application/json',
          },
        }),
    })

    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('Content-Type')).toBe('application/json')
    expect(await response.text()).toBe('api')
  })
})

describe('the direct route', () => {
  it("passes the request on as it is, with forwarding headers, and the API's answer back", async () => {
    const { response, sent } = await send(
      '/api/v1/projects?limit=5',
      { method: 'DELETE', headers: { Cookie: 'protolims_session=abc' } },
      { answer: () => new Response('api', { headers: { 'Cache-Control': 'private' } }) },
    )

    expect(sent.url).toBe(`${API_ORIGIN}/api/v1/projects?limit=5`)
    expect(sent.method).toBe('DELETE')
    expect(sent.headers.get('Cookie')).toBe('protolims_session=abc')
    expect(sent.headers.get('X-Forwarded-Host')).toBe('protolims.org')
    expect(sent.headers.get('X-Forwarded-Proto')).toBe('https')
    expect(sent.headers.get(PROXY_KEY_HEADER)).toBeNull()
    expect(response.headers.get('Cache-Control')).toBe('private')
    expect(await response.text()).toBe('api')
  })
})

describe.each([
  ['the shared route', '/api/v1/projects', undefined],
  ['the direct route', '/api/v1/auth/x', undefined],
])('on %s', (_, path, init) => {
  it('adds the proxy key to the request, and never to the answer', async () => {
    const { response, sent } = await send(path, init, {
      env: makeEnv({ ...VERSION, PROXY_KEY: 'secret' }).env,
    })

    expect(sent.headers.get(PROXY_KEY_HEADER)).toBe('secret')
    expect([...response.headers.values()]).not.toContain('secret')
  })

  it('passes redirects back, with the security headers', async () => {
    const { response, options } = await send(path, init, {
      answer: () =>
        new Response(null, { status: 302, headers: { Location: 'https://orcid.org/x' } }),
    })

    expect(options?.redirect).toBe('manual')
    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('https://orcid.org/x')
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(response.headers.get(name)).toBe(value)
    }
  })
})

describe('addresses that are not the API', () => {
  const page = () =>
    new Response('<html>app</html>', {
      headers: { 'Content-Type': 'text/html', ETag: '"a"', 'X-Frame-Options': 'DENY' },
    })

  async function open(path: string, init?: RequestInit, answer: () => Response = page) {
    const api = stubApi()
    const assets = vi.fn<(request: Request) => Promise<Response>>(() => Promise.resolve(answer()))
    const env = { API_ORIGIN, ASSETS: { fetch: assets } } as unknown as Env
    const request = new Request(SITE + path, init) as Parameters<typeof worker.fetch>[0]
    const response = await worker.fetch(request, env)
    expect(api).not.toHaveBeenCalled()
    return { response, assets }
  }

  it.each([
    ['/projects', 200],
    ['/projects/P1/studies/S1', 200],
    ['/no-such-page', 404],
    ['/wp-login.php', 404],
    ['/api', 404],
  ])('gives the page at %s with status %i', async (path, status) => {
    const { response } = await open(path)

    expect(response.status).toBe(status)
    expect(Object.fromEntries(response.headers)).toEqual(Object.fromEntries(page().headers))
    expect(await response.text()).toBe('<html>app</html>')
  })

  it.each([
    ['/projects?q=a', 200],
    ['/no-such-page?q=a', 404],
  ])('asks for the home page, whatever the query, for %s', async (path, status) => {
    const { response, assets } = await open(path)

    expect(response.status).toBe(status)
    expect(assets).toHaveBeenCalledOnce()
    expect(assets.mock.calls[0][0].url).toBe(`${SITE}/`)
  })

  it.each([
    ['/projects', 200],
    ['/no-such-page', 404],
  ])('answers HEAD for %s with status %i', async (path, status) => {
    const { response, assets } = await open(
      path,
      { method: 'HEAD' },
      () => new Response(null, page()),
    )

    expect(response.status).toBe(status)
    expect(response.body).toBeNull()
    expect(assets.mock.calls[0][0].method).toBe('HEAD')
  })

  it("passes none of the visitor's headers on", async () => {
    const { assets } = await open('/no-such-page', {
      headers: { 'If-None-Match': '"a"', Cookie: 'protolims_session=abc', Accept: 'text/html' },
    })

    expect([...assets.mock.calls[0][0].headers]).toEqual([])
  })

  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])(
    'refuses %s without asking for a file',
    async (method) => {
      const { response, assets } = await open('/projects', { method })

      expect(response.status).toBe(405)
      expect(response.headers.get('Allow')).toBe('GET, HEAD')
      expect(response.body).toBeNull()
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        expect(response.headers.get(name)).toBe(value)
      }
      expect(assets).not.toHaveBeenCalled()
    },
  )

  it.each([304, 500])('passes on an answer of %i, even where there is no page', async (status) => {
    const answer = new Response(null, { status })

    const { response } = await open('/no-such-page', undefined, () => answer)

    expect(response).toBe(answer)
  })
})

describe('wrangler.jsonc', () => {
  interface Bindings {
    version_metadata?: unknown
    assets?: { not_found_handling?: string; run_worker_first?: string[] }
  }
  const config = ts.parseConfigFileTextToJson('wrangler.jsonc', wranglerFile).config as Bindings & {
    env: { production: Bindings }
  }

  // Environments don't inherit the binding, so production has to have its own.
  it.each([
    ['staging', config],
    ['production', config.env.production],
  ])('gives the Worker its version ID on %s', (_, environment) => {
    expect(environment.version_metadata).toEqual({ binding: 'CF_VERSION_METADATA' })
  })

  // Environments do inherit the assets settings, unless they have their own.
  it.each([
    ['staging', config],
    ['production', config.env.production],
  ])('leaves addresses with no file to the Worker, except assets, on %s', (_, environment) => {
    const assets = environment.assets ?? config.assets

    expect(assets?.not_found_handling).toBe('none')
    expect(assets?.run_worker_first).toEqual(['/api/*', '!/assets/*'])
  })
})

describe('public/_headers', () => {
  it("gives the website's own files the same security headers as the API's", () => {
    const lines = headersFile.split('\n').map((line) => line.trim())
    expect(lines).toContain('/*')
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(lines).toContain(`${name}: ${value}`)
    }
  })

  it("lets pages run only the site's own scripts", () => {
    const policy = SECURITY_HEADERS['Content-Security-Policy']
    expect(policy).toContain("script-src 'self';")
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(policy).toContain("frame-ancestors 'none'")
  })
})
