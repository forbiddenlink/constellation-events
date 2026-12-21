// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockMarketplaceSession } from '@/test/mock-marketplace-session'

// Unmocked AWS SDK: presigning is computed locally, with dummy credentials.
const R2_STUBS = {
  R2_BUCKET: 'bucket',
  R2_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
  R2_ACCESS_KEY_ID: 'dummy',
  R2_SECRET_ACCESS_KEY: 'dummy',
  R2_PUBLIC_BASE: 'https://pub.example.r2.dev',
}

async function requestUpload(size: number) {
  vi.resetModules()
  mockMarketplaceSession({ id: 'user-1' })
  for (const [key, value] of Object.entries(R2_STUBS)) vi.stubEnv(key, value)
  const { POST } = await import('./route')
  return POST(
    new Request('http://localhost/api/marketplace/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({ filename: 'a.png', contentType: 'image/png', size }),
    })
  )
}

describe('marketplace presigned upload', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('signs the content length and type, without an empty-body checksum', async () => {
    const response = await requestUpload(1024)
    const body = (await response.json()) as { uploadUrl: string }
    const query = new URL(body.uploadUrl).searchParams

    expect(query.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host')
    expect([...query.keys()].filter((key) => key.toLowerCase().includes('checksum'))).toEqual([])
  })

  it('rejects a fractional size', async () => {
    const response = await requestUpload(10.5)
    expect(response.status).toBe(400)
  })
})
