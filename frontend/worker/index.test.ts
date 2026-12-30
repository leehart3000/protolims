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
    ['/api', true],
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

describe('wrangler.jsonc', () => {
  interface Bindings {
    version_metadata?: unknown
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
