import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))
const url = 'https://librettocms.com/api/mcp'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'libretto-config-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const home = join(root, 'home')
  const cwd = join(root, 'project')
  mkdirSync(home)
  mkdirSync(cwd)
  const run = (...args) => {
    const env = { HOME: home, USERPROFILE: home, PATH: home, SystemRoot: process.env.SystemRoot }
    const result = spawnSync(process.execPath, [cli, 'mcp', 'configure', ...args], { cwd, env, encoding: 'utf8' })
    assert.ifError(result.error)
    assert.doesNotMatch(result.stdout + result.stderr, /secret-value/)
    return result
  }
  return { home, cwd, run }
}

test('the package exposes only the Libretto CMS command shown in help', t => {
  const { run } = fixture(t)
  const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.name, 'create-librettocms')
  assert.deepEqual(manifest.bin, { 'create-librettocms': 'cli.mjs' })
  const help = run('--help')
  assert.equal(help.status, 0)
  assert.match(help.stdout, /^create-librettocms mcp configure /)
})

test('discovery and previews leave both roots unchanged and never run clients', t => {
  const { home, cwd, run } = fixture(t)
  const binary = process.platform === 'win32' ? 'claude.cmd' : 'claude'
  writeFileSync(join(home, binary), 'exit 1', { mode: 0o700 })
  mkdirSync(join(home, '.cursor'))
  const result = run()
  assert.match(result.stdout, /claude detected/)
  assert.match(result.stdout, /cursor detected/)
  assert.match(result.stdout, /windsurf not detected/)
  assert.match(run('--help').stdout, /--apply/)
  assert.match(run('--client', 'windsurf').stdout, /Would add/)
  for (const flags of [['--apply'], ['--client', 'other'], ['--client', 'cursor', '--apply', '--client', 'claude'], ['--apply', '--client', 'cursor', '--force']]) {
    assert.equal(run(...flags).status, 1)
  }
  assert.deepEqual(readdirSync(cwd), [])
  assert.deepEqual(readdirSync(home).sort(), ['.cursor', binary])
})

for (const [name, path, expected] of [
  ['claude', '.mcp.json', { mcpServers: { libretto: { type: 'http', url } } }],
  ['cursor', '.cursor/mcp.json', { mcpServers: { libretto: { url } } }],
  ['vscode', '.vscode/mcp.json', { servers: { libretto: { type: 'http', url } } }],
  ['windsurf', '.codeium/windsurf/mcp_config.json', { mcpServers: { libretto: { serverUrl: url } } }],
  ['codex', '.codex/config.toml', '[mcp_servers.libretto]\nurl = "' + url + '"\n'],
]) {
  test(name + ' writes the intended format once', t => {
    const { home, cwd, run } = fixture(t)
    const file = join(name === 'windsurf' ? home : cwd, path)
    const apply = () => run('--client', name, '--apply')
    assert.equal(apply().status, 0)
    const before = readFileSync(file, 'utf8')
    assert.deepEqual(name === 'codex' ? before : JSON.parse(before), expected)
    assert.match(apply().stdout, /Already configured/)
    assert.equal(readFileSync(file, 'utf8'), before)
  })
}

test('keeps JSON fields and exact original literals, rejects ambiguous input', t => {
  const { cwd, run } = fixture(t)
  const path = join(cwd, '.mcp.json')
  const apply = () => run('--client', 'claude', '--apply')
  const other = '"other": {"url":"secret-value","id":99999999999999999999}'
  writeFileSync(path, '{"inputs":[{"label":"}"}], "mcpServers":{' + other + '}}')
  assert.equal(apply().status, 0)
  const actual = readFileSync(path, 'utf8')
  assert.ok(actual.includes(other))
  assert.equal(JSON.parse(actual).mcpServers.libretto.url, url)
  for (const source of ['secret-value', '{"mcpServers":[]}', '{"mcpServers":{},"mcpServers":{}}',
    '{"mcpServers":{"libretto":{"url":"secret-value"}}}', '{"servers":{}}', '{"mcpServers":{"other":{"url":"' + url + '"}}}']) {
    writeFileSync(path, source)
    assert.equal(apply().status, 1)
    assert.equal(readFileSync(path, 'utf8'), source)
  }
})

test('keeps unrelated TOML and refuses ambiguous sections', t => {
  const { cwd, run } = fixture(t)
  const path = join(cwd, '.codex/config.toml')
  mkdirSync(join(cwd, '.codex'))
  const apply = () => run('--client', 'codex', '--apply')
  const source = '# sample\nmodel = "secret-value"\n[mcp_servers.other]\nurl = "elsewhere"'
  writeFileSync(path, source)
  assert.equal(apply().status, 0)
  assert.ok(readFileSync(path, 'utf8').startsWith(source))
  for (const conflict of ['[mcp_servers.libretto]\nurl = "secret-value"', 'mcp_servers.libretto.url = "secret-value"', '[mcp_servers]\nlibretto = true']) {
    writeFileSync(path, conflict)
    assert.equal(apply().status, 1)
    assert.equal(readFileSync(path, 'utf8'), conflict)
  }
})

test('rejects a linked project directory', { skip: process.platform === 'win32' }, t => {
  const { home, cwd, run } = fixture(t)
  symlinkSync(home, join(cwd, '.cursor'))
  assert.equal(run('--client', 'cursor', '--apply').status, 1)
  assert.deepEqual(readdirSync(home), [])
})
