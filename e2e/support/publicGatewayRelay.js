import { Buffer } from 'node:buffer'
import { request as httpRequest } from 'node:http'

export async function relayPublicGateway(page, host = 'simulated.ngrok-free.app') {
  await page.route(`https://${host}/**`, async (route) => {
    const request = route.request()
    const incoming = request.headers()
    const headers = Object.fromEntries(Object.entries(incoming)
      .filter(([key]) => !['host', 'content-length', 'connection', 'accept-encoding'].includes(key)))
    headers.host = host
    headers['accept-encoding'] = 'identity'

    const response = await new Promise((resolve, reject) => {
      const target = new URL(request.url())
      const upstream = httpRequest({
        hostname: '127.0.0.1',
        port: 8002,
        path: `${target.pathname}${target.search}`,
        method: request.method(),
        headers,
      }, (result) => {
        const chunks = []
        result.on('data', (chunk) => chunks.push(chunk))
        result.on('end', () => resolve({
          status: result.statusCode,
          headers: result.headers,
          body: Buffer.concat(chunks),
        }))
      })
      upstream.on('error', reject)
      upstream.end(['GET', 'HEAD'].includes(request.method()) ? undefined : request.postDataBuffer())
    })
    const outgoing = { ...response.headers }
    const cookies = response.headers['set-cookie'] ?? []
    if (cookies.length) outgoing['set-cookie'] = cookies.join('\n')
    delete outgoing['content-encoding']
    delete outgoing['transfer-encoding']
    delete outgoing['content-length']

    await route.fulfill({ status: response.status, headers: outgoing, body: response.body })
  })
}
