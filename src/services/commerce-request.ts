import { ApiError } from '../lib/api-error'

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const url = new URL(request.url)
  const host = request.headers.get('host')
  const hostUrl = `${url.protocol}//${host}`
  const publicOrigin = host && URL.canParse(hostUrl) ? new URL(hostUrl).origin : url.origin
  const authOrigin = process.env.AUTH_URL ? new URL(process.env.AUTH_URL).origin : publicOrigin
  if (request.headers.get('sec-fetch-site') === 'cross-site' ||
    (origin && origin !== publicOrigin && origin !== authOrigin)) {
    throw new ApiError(403, 'Nguồn yêu cầu không hợp lệ.')
  }
}
