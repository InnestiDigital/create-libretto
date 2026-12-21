import { isDeepStrictEqual } from 'node:util'

export const url = 'https://librettocms.com/api/mcp'
const http = { type: 'http', url }
export const clients = {
  claude: { command: 'claude', marker: '.claude', path: '.mcp.json', key: 'mcpServers', entry: http },
  cursor: { command: 'cursor', marker: '.cursor', path: '.cursor/mcp.json', key: 'mcpServers', entry: { url } },
  vscode: { command: 'code', marker: '.vscode', path: '.vscode/mcp.json', key: 'servers', entry: http },
  codex: { command: 'codex', marker: '.codex', path: '.codex/config.toml' },
  windsurf: { command: 'windsurf', marker: '.codeium/windsurf', path: '.codeium/windsurf/mcp_config.json', user: true, key: 'mcpServers', entry: { serverUrl: url } },
}

export function requireSafe(ok) {
  if (!ok) throw new Error('Conflicting or unsupported configuration. Review the target manually.')
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)

// JSON.parse validates syntax but silently collapses duplicate keys. Locate the
// insertion point in the original text so even unrelated numeric literals survive.
function objectStart(source, key) {
  const keys = []
  let start
  let opening = false
  for (const token of source.matchAll(/"(?:[^"\\]|\\.)*"\s*:|"(?:[^"\\]|\\.)*"|[{}]/g)) {
    const [part] = token
    if (part === '{') {
      if (opening) start = token.index
      opening = false
      keys.push(new Set())
    } else if (part === '}') keys.pop()
    else if (part.endsWith(':')) {
      const name = JSON.parse(part.slice(0, -1))
      const names = keys.at(-1)
      requireSafe(!names.has(name))
      names.add(name)
      opening = keys.length === 1 && name === key
    }
  }
  return start
}

function jsonChange({ key, entry }, source) {
  if (source === undefined) return JSON.stringify({ [key]: { libretto: entry } }, null, 2) + '\n'
  const root = JSON.parse(source)
  requireSafe(record(root) && !Object.hasOwn(root, key === 'servers' ? 'mcpServers' : 'servers'))
  const existing = Object.hasOwn(root, key)
  const servers = existing ? root[key] : {}
  requireSafe(record(servers))
  const start = objectStart(source, key)
  requireSafe(!existing || start !== undefined)
  for (const [name, server] of Object.entries(servers)) {
    requireSafe(record(server))
    if (name === 'libretto') requireSafe(isDeepStrictEqual(server, entry))
    else requireSafe(name.toLowerCase() !== 'libretto' && server.url !== url && server.serverUrl !== url)
  }
  if (Object.hasOwn(servers, 'libretto')) return source
  const at = (start ?? source.indexOf('{')) + 1
  const addition = existing ? { libretto: entry } : { [key]: { libretto: entry } }
  const comma = Object.keys(existing ? servers : root).length ? ', ' : ''
  return source.slice(0, at) + JSON.stringify(addition).slice(1, -1) + comma + source.slice(at)
}

// A deliberately narrow TOML subset. Never guess where multiline values,
// dotted assignments, quoted keys or inline server tables end.
function tomlChange(source = '') {
  const target = 'mcp_servers.libretto'
  const sections = new Set()
  const assignments = new Map()
  let section = ''
  for (const line of source.split(/\r?\n/)) {
    if (/^[ \t]*(?:#.*)?$/.test(line)) continue
    const header = /^\s*\[([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*)\]\s*(?:#.*)?$/.exec(line)
    if (header) {
      section = header[1]
      requireSafe(!sections.has(section))
      if (section.toLowerCase().startsWith(target + '.') || section.toLowerCase() === target) requireSafe(section === target)
      sections.add(section)
      continue
    }
    const field = /^\s*([a-zA-Z0-9_-]+)\s*=\s*("(?:[^"\\\x00-\x1f]|\\["\\bfnrt])*"|true|false|-?(?:0|[1-9]\d*))\s*(?:#.*)?$/.exec(line)
    requireSafe(field)
    const key = section ? section + '.' + field[1] : field[1]
    requireSafe(!assignments.has(key) && key !== 'mcp_servers')
    if (section === target) requireSafe(field[1] === 'url' && field[2] === JSON.stringify(url))
    else requireSafe(!field[2].includes(url))
    assignments.set(key, field[2])
  }
  for (const name of [...sections, target]) {
    const parts = name.split('.')
    while (parts.length) {
      requireSafe(!assignments.has(parts.join('.')))
      parts.pop()
    }
  }
  if (sections.has(target)) {
    requireSafe(assignments.has(target + '.url'))
    return source
  }
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  return (source ? source + newline : '') + '[' + target + ']' + newline + 'url = ' + JSON.stringify(url) + newline
}

export function change(client, source) {
  return client.key ? jsonChange(client, source) : tomlChange(source)
}
