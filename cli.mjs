#!/usr/bin/env node
import { accessSync, constants, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, linkSync } from 'node:fs'
import { delimiter, dirname, isAbsolute, join } from 'node:path'
import { homedir } from 'node:os'
import { change, clients, requireSafe, url } from './config.mjs'

const help = [
  'create-librettocms mcp configure [--client NAME] [--apply]',
  'Clients: claude, cursor, vscode, codex, windsurf',
  'Default: detect clients and preview only. --apply requires one explicit client.',
  'Run from the project root. Windsurf uses its user profile.',
  'No credentials required. Sign in through the client after configuration.',
].join('\n')

function detected(client) {
  if (existsSync(join(homedir(), client.marker))) return true
  const extensions = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : ['']
  return (process.env.PATH ?? '').split(delimiter).filter(isAbsolute).some(dir => extensions.some(ext => {
    try {
      const path = join(dir, client.command + ext)
      accessSync(path, constants.X_OK)
      return statSync(path).isFile()
    } catch { return false }
  }))
}

function read(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return undefined
  requireSafe(stat.isFile() && stat.nlink === 1 && stat.size <= 2 ** 20)
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path))
}

function save(path, before, after) {
  // Share the exclusive write path with the 0.1.0 helper during upgrades.
  const tmp = path + '.create-libretto.tmp'
  writeFileSync(tmp, after, { flag: 'wx', mode: 0o600 })
  try {
    requireSafe(read(path) === before)
    if (before === undefined) linkSync(tmp, path)
    else renameSync(tmp, path)
  } finally { rmSync(tmp, { force: true }) }
}

function configure(client, apply) {
  let root = client.user ? homedir() : process.cwd()
  requireSafe(isAbsolute(root))
  const path = join(root, client.path)
  console.log((apply ? 'Target ' : 'Dry run ') + path)
  for (const dir of client.path.split('/').slice(0, -1)) {
    root = join(root, dir)
    const stat = lstatSync(root, { throwIfNoEntry: false })
    requireSafe(!stat || stat.isDirectory())
  }
  const before = read(path)
  const after = change(client, before)
  if (after === before) return console.log('Already configured.')
  if (!apply) return console.log('Would add libretto at ' + url + '. Repeat with --apply to write.')
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  save(path, before, after)
  console.log('Added libretto. Open the client and sign in when prompted.')
}

function main([verb, action, ...args]) {
  if (!verb || verb === '--help' || args.includes('--help')) return console.log(help)
  requireSafe(verb === 'mcp' && action === 'configure')
  let name
  let apply = false
  while (args.length) {
    const flag = args.shift()
    if (flag === '--apply' && !apply) apply = true
    else if (flag === '--client' && !name) {
      name = args.shift()
      requireSafe(Object.hasOwn(clients, name))
    } else throw new Error()
  }
  if (name) return configure(clients[name], apply)
  requireSafe(!apply)
  console.log('Dry run. Add libretto at ' + url + ' with --client NAME.')
  for (const [id, client] of Object.entries(clients)) {
    console.log(id + (detected(client) ? ' detected' : ' not detected') + '  ' + (client.user ? '~/' : './') + client.path)
  }
}

try {
  main(process.argv.slice(2))
} catch {
  // Files and parser errors can contain private values. Never echo them.
  console.error('Cannot configure. Check arguments, permissions, file format and existing server names. See --help.')
  process.exitCode = 1
}
