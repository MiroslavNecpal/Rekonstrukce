import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, extname } from 'node:path'
import { tmpdir } from 'node:os'

const PHOTO_DIR = join(import.meta.dirname, 'podklady', 'fotky')

/**
 * Nahrávanie fotiek súčasného stavu priamo z appky (len pri `npm run dev`).
 * POST /api/fotky, telo = súbor. Uloží do podklady/fotky/ (mimo gitu),
 * HEIC/PNG prevedie na JPEG cez macOS `sips`, duplicity (rovnaký obsah) preskočí.
 */
function photoUpload(): Plugin {
  return {
    name: 'photo-upload',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/fotky', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        const chunks: Buffer[] = []
        req.on('data', (c: Buffer) => chunks.push(c))
        req.on('end', () => {
          const body = Buffer.concat(chunks)
          const reply = (status: string) => {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ status }))
          }
          if (body.length === 0) return reply('empty')
          mkdirSync(PHOTO_DIR, { recursive: true })
          const id = createHash('sha1').update(body).digest('hex').slice(0, 12)
          const out = join(PHOTO_DIR, `${id}.jpg`)
          if (existsSync(out)) return reply('duplicate')
          const name = String(req.headers['x-file-name'] ?? 'foto.jpg')
          const tmp = join(tmpdir(), `foto-${id}${extname(name).toLowerCase() || '.jpg'}`)
          writeFileSync(tmp, body)
          execFile('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '-Z', '2400', tmp, '--out', out], (err) => {
            rmSync(tmp, { force: true })
            if (err) {
              res.statusCode = 415
              return reply('unsupported')
            }
            reply('added')
          })
        })
      })
    },
  }
}

// Vlastný pevný port, aby sa appka nebila s inými projektmi na 5173.
// open: true → po `npm run dev` sa sama otvorí v prehliadači.
// `npm run build:public` = verejná verzia pre GitHub Pages: podadresár repozitára, bez fotiek bytu
// a bez adresy v logu (VITE_LOGO_NAME z .env.public prebije .env.local)
export default defineConfig(({ mode }) => ({
  base: mode === 'public' ? '/Rekonstrukce/' : '/',
  resolve: {
    // podklady/ (fotky bytu, výhľady z okien a výkresy) sa do verejnej verzie nedostanú
    alias:
      mode === 'public'
        ? [
            { find: /^\.\/photoFiles$/, replacement: join(import.meta.dirname, 'src/ui/photoFiles.public.ts') },
            { find: /^\.\/viewFiles$/, replacement: join(import.meta.dirname, 'src/scene/viewFiles.public.ts') },
            { find: /^\.\/drawingFiles$/, replacement: join(import.meta.dirname, 'src/ui/drawingFiles.public.ts') },
          ]
        : [],
  },
  plugins: [react(), photoUpload()],
  server: {
    port: 5280,
    strictPort: true,
    open: true,
  },
}))
