// Копирует установленный из npm сьют в каталог IPS и настраивает opencode.json.
// Корень IPS ищется в IPS_ROOT / IPS_ROOT_DIR, иначе — от расположения node_modules рядом с IPS-MCP.
import { existsSync, mkdirSync, cpSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(here, '..')

// npm может отключить скрипты (--ignore-scripts) — тогда ничего не делаем молча.
if (process.env.IPS_SKIP_INSTALL === '1') {
  console.log('[ips-helper-suite-5] Установка в каталог IPS пропущена (IPS_SKIP_INSTALL=1).')
  process.exit(0)
}

function findIpsMcp() {
  const explicit = process.env.IPS_MCP_PATH || (process.env.IPS_ROOT ? join(process.env.IPS_ROOT, 'IPS-MCP') : '')
  if (explicit) return resolve(explicit)

  // node_modules лежит в каталоге установки, а IPS-MCP — в корне IPS; проверяем соседей на каждом уровне.
  let dir = pkgRoot
  while (dir && dir !== dirname(dir)) {
    const direct = join(dir, 'IPS-MCP')
    if (existsSync(join(direct, 'src'))) return direct
    try {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const candidate = join(dir, entry.name, 'IPS-MCP')
        if (existsSync(join(candidate, 'src'))) return candidate
      }
    } catch { /* каталог может быть недоступен — пропускаем */ }
    dir = dirname(dir)
  }
  return null
}

const ipsMcp = findIpsMcp()
if (!ipsMcp) {
  console.log('[ips-helper-suite-5] IPS-MCP не найден.')
  console.log('  Задайте IPS_MCP_PATH=<путь к IPS-MCP> или IPS_ROOT=<корень IPS> и повторите npm install,')
  console.log("  либо выполните: powershell -File install-ips-suite.ps1 -IPSMcpPath '<путь к IPS-MCP>'")
  process.exit(0)
}
const ipsRoot = dirname(ipsMcp)

const target = join(ipsRoot, 'ips-helper-suite-5')
for (const entry of ['SKILL.md', 'AGENTS.md', 'README.md', 'manuals', 'references', 'shared', 'skills']) {
  const from = join(pkgRoot, entry)
  if (existsSync(from)) cpSync(from, join(target, entry), { recursive: true, force: true })
}
// Кэши локальных запусков и каталоги evaluations в целевой каталог не переносим.
for (const rel of readdirSync(target, { recursive: true })) {
  const name = basename(join(target, rel))
  if (name === '__pycache__' || name.endsWith('-workspace')) {
    rmSync(join(target, rel), { recursive: true, force: true })
  }
}

// Любой абсолютный путь, оканчивающийся на ips-helper-suite-5, заменяем на фактический каталог установки.
const pathPattern = /[A-Za-z]:[^\r\n]*?ips-helper-suite-5/g
const files = readdirSync(target, { recursive: true }).filter((f) => /\.(md|json|py)$/i.test(f))
for (const rel of files) {
  const full = join(target, rel)
  const text = readFileSync(full, 'utf8')
  if (!pathPattern.test(text)) continue
  pathPattern.lastIndex = 0
  writeFileSync(full, text.replace(pathPattern, target), 'utf8')
}

// opencode.json в корне IPS: дочерние скиллы, маршрутизатор и MCP.
const configPath = join(ipsRoot, 'opencode.json')
let config = {}
if (existsSync(configPath)) {
  try { config = JSON.parse(readFileSync(configPath, 'utf8')) || {} } catch { config = {} }
}
const skills = [
  'skills/ips-system-helper',
  'skills/ips-programmer',
  'skills/ips-technologist',
  'skills/ips-workflow',
].map((p) => join(target, p))
const kept = (config.skills || []).filter((p) => !/ips-helper-suite-5/.test(p))
config.skills = [...skills, ...kept]
config.$schema = config.$schema || 'https://opencode.ai/config.json'
config.mcp = {
  ...(config.mcp || {}),
  ips: {
    type: 'local',
    command: [process.env.IPS_PYTHON || 'python', '-m', 'ips_mcp.server'],
    enabled: true,
    timeout: 20000,
    environment: {
      PYTHONPATH: join(ipsMcp, 'src'),
      IPS_CONFIG: join(ipsMcp, 'config.json'),
      IPS_AUDIT_LOG: process.env.IPS_AUDIT_LOG || '',
    },
  },
}
mkdirSync(ipsRoot, { recursive: true })
writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8')

console.log(`[ips-helper-suite-5] Установлено в ${target}`)
console.log(`[ips-helper-suite-5] Конфиг обновлён: ${configPath}`)
