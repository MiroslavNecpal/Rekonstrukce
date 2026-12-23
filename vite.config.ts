import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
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

/** Po zmene kódu alebo dát sa stránka pri vývoji načíta celá: po výmene častí za behu by panely a obraz mohli mať každý iný stav. */
function celaStranka(): Plugin {
  return {
    name: 'cela-stranka',
    apply: 'serve',
    handleHotUpdate({ file, server }) {
      if (!/\/(src|data)\/.*\.tsx?$/.test(file)) return
      server.ws.send({ type: 'full-reload' })
      return []
    },
  }
}

/** skutočné veľkosti obrázkov návrhu podľa súborov na disku (pre priebeh sťahovania); najprv fotky, potom výmena dekorov */
function indexSVelkostami(dir: string): string {
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as Record<string, { miesta: { id: string }[]; pripona: string; tvar?: string; uhly?: number; velkosti?: Record<string, number> }>
  for (const [kluc, s] of Object.entries(index)) {
    const uhly = Array.from({ length: s.uhly ?? 0 }, (_, i) => `domcek-${String(i).padStart(2, '0')}`)
    const steny = [0, 1, 2, 3, 4, 5]
    const mena = [
      ...uhly,
      ...s.miesta.flatMap((m) => [`${m.id}-nahlad`, ...steny.map((i) => `${m.id}-${i}`)]),
      ...(s.tvar ? [...uhly.flatMap((u) => [`${u}-n-0`, `${u}-d-0`]), ...s.miesta.flatMap((m) => steny.flatMap((i) => [`${m.id}-n-${i}`, `${m.id}-d-${i}`]))] : []),
    ].map((x) => `${x}.${s.pripona}`)
    // prázdny byt pod presúvaným nábytkom
    const nabytok = join(dir, kluc, 'nabytok.json')
    if (existsSync(nabytok)) {
      const miesta = JSON.parse(readFileSync(nabytok, 'utf8')) as Record<string, { prazdne: number[] }>
      mena.push('nabytok.json')
      for (const [m, { prazdne }] of Object.entries(miesta)) mena.push(...(m === 'domcek' ? uhly.map((u) => `${u}-p-0`) : prazdne.map((i) => `${m}-p-${i}`)).map((x) => `${x}.${s.pripona}`))
    }
    s.velkosti = Object.fromEntries(mena.map((f) => [f, statSync(join(dir, kluc, f)).size]))
  }
  return JSON.stringify(index)
}

/** Do zostaveného webu doplní zmerané veľkosti; chýbajúci obrázok zostavenie zastaví. */
function velkostiFotiek(): Plugin {
  let von = ''
  return {
    name: 'velkosti-fotiek',
    apply: 'build',
    configResolved: (c) => void (von = join(c.root, c.build.outDir, 'fotky360')),
    closeBundle: () => {
      if (existsSync(join(von, 'index.json'))) writeFileSync(join(von, 'index.json'), indexSVelkostami(von))
    },
  }
}

/** Uloženie pripravených 360° fotiek (len pri `npm run dev`) do public/fotky360/ a zápis do index.json. */
function fotky360(): Plugin {
  const DIR = join(import.meta.dirname, 'public', 'fotky360')
  return {
    name: 'fotky360',
    apply: 'serve',
    configureServer(server) {
      // Vite nevidí súbory z public/ uložené až po štarte servera → čítajú sa priamo z disku
      server.middlewares.use('/fotky360', (req, res) => {
        const cesta = /^\/((?:[0-9a-f]{16}\/)?[a-z0-9-]+\.(webp|json))(\?|$)/.exec(req.url ?? '')
        const f = cesta && join(DIR, cesta[1])
        if (!f || !existsSync(f)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', cesta[2] === 'json' ? 'application/json' : 'image/webp')
        if (cesta[1] === 'index.json' && !process.env.FOTKY) return res.end(indexSVelkostami(DIR))
        res.end(req.method === 'HEAD' ? undefined : readFileSync(f))
      })
      server.middlewares.use('/api/fotky360', (req, res) => {
        const cast = /^\/([0-9a-f]{16}|index)\/([a-z0-9-]+)(\.webp|\.json)?$/.exec(req.url ?? '')
        // vlastná hlavička: cudzia stránka ju bez povolenia poslať nemôže
        if (req.method !== 'POST' || !cast || req.headers['x-fotky'] !== '1') {
          res.statusCode = 400
          res.end()
          return
        }
        const chunks: Buffer[] = []
        req.on('data', (c: Buffer) => chunks.push(c))
        req.on('end', () => {
          const telo = Buffer.concat(chunks)
          if (cast[1] === 'index') {
            const f = join(DIR, 'index.json')
            const index = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
            index[cast[2]] = JSON.parse(telo.toString())
            mkdirSync(DIR, { recursive: true })
            writeFileSync(f, JSON.stringify(index))
          } else {
            mkdirSync(join(DIR, cast[1]), { recursive: true })
            writeFileSync(join(DIR, cast[1], `${cast[2]}${cast[3] ?? '.webp'}`), telo)
          }
          res.end('ok')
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
  // `npm run fotky` beží popri `npm run dev`, preto má vlastnú vyrovnávaciu pamäť
  cacheDir: process.env.FOTKY ? (process.env.FOTKY_CACHE ?? 'node_modules/.vite-fotky') : undefined,
  plugins: [react(), celaStranka(), photoUpload(), fotky360(), velkostiFotiek()],
  server: {
    port: 5280,
    strictPort: true,
    open: true,
    // `npm run fotky`: žiadne obnovovanie – zmena v kóde ani uložená fotka nesmie prerušiť hodinový výpočet
    ...(process.env.FOTKY ? { hmr: false, watch: null } : { watch: { ignored: ['**/public/fotky360/**'] } }),
  },
}))
