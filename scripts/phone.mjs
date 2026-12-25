// Opens the finished build to phones on the same Wi-Fi.      npm run phone
// A phone only lends its camera to a secure page, so this makes a certificate for this computer's address. Nobody vouches for it,
// which is why the phone shows a warning once: choose "Advanced", then "Proceed" (Android) or "Show Details", then "visit this website" (iPhone).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
const ip = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))?.address
if (!ip) { console.log('This computer is not on a Wi-Fi network.'); process.exit(1) }
const dir = '.phone'; mkdirSync(dir, { recursive: true })
if (!existsSync(`${dir}/cert.pem`) || readFileSync(`${dir}/for.txt`, 'utf8') !== ip) {
  const args = ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-keyout', `${dir}/key.pem`, '-out', `${dir}/cert.pem`, '-subj', '/CN=Yosh on this Wi-Fi', '-addext', `subjectAltName=IP:${ip},DNS:localhost`]
  const tool = ['openssl', 'C:/Program Files/Git/usr/bin/openssl.exe', 'C:/Program Files/Git/mingw64/bin/openssl.exe'].find((t) => { try { execFileSync(t, ['version'], { stdio: 'ignore' }); return true } catch { return false } })
  if (!tool) { console.log('OpenSSL is needed to make the certificate. It comes with Git.'); process.exit(1) }
  execFileSync(tool, args, { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }); writeFileSync(`${dir}/for.txt`, ip)
}
Object.assign(process.env, { CERT: dir, PORT: process.env.PORT ?? '4443', HELLO: `On your phone, on the same Wi-Fi, open   https://${ip}:${process.env.PORT ?? '4443'}` })
await import('./serve.mjs')
