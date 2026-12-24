/** Keeps one busy visitor from using up the shared allowance. Counted per server instance, which is enough for a demo. */
const PER_MINUTE = 20
const recent: number[] = []

export function overLimit(now: number): boolean {
  while (recent.length && now - recent[0]! > 60_000) recent.shift()
  if (recent.length >= PER_MINUTE) return true
  recent.push(now)
  return false
}

export const reply = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

/** Browsers say which site a request comes from. Other sites may not spend our allowance. */
export function fromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try { return new URL(origin).host === (request.headers.get('host') ?? new URL(request.url).host) } catch { return false }
}
