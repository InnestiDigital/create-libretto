# create-librettocms

Connect a coding client to Libretto’s remote MCP server. The helper uses Node.js 22.13 or later and makes no network requests. It has no runtime dependencies.

**The npm registry package `create-libretto` belongs to another project.** Starting with version 0.1.1, the Libretto CMS helper and its executable are named `create-librettocms`. Existing `libretto` MCP entries continue to work.

[Guide and runnable example](https://docs.librettocms.com/developers/create-librettocms) · [Guida ed esempio in italiano](https://docs.librettocms.com/it/developers/create-librettocms)

## Run from npm

From the target project's root, preview the change, then repeat with `--apply` to write it.

```sh
npx create-librettocms@0.1.1 mcp configure --client cursor
```

## Install the release archive

Use this for an offline installation. Download `create-librettocms-0.1.1.tgz` and `SHA256SUMS` from the [Innesti Digital 0.1.1 release](https://github.com/InnestiDigital/create-libretto/releases/tag/v0.1.1) into one folder. From that folder, verify the checksum and install the helper outside your project.

```sh
shasum -a 256 -c SHA256SUMS &&
  npm install --prefix "$HOME/.local/librettocms-setup" --offline --ignore-scripts --no-audit --no-fund ./create-librettocms-0.1.1.tgz
```

## Configure a client

With the archive installed, run from the target project's root. The first two commands preview the detected clients and the proposed Cursor change. Run the third only if you want to apply that change.

```sh
"$HOME/.local/librettocms-setup/node_modules/.bin/create-librettocms" mcp configure
"$HOME/.local/librettocms-setup/node_modules/.bin/create-librettocms" mcp configure --client cursor
```

```sh
"$HOME/.local/librettocms-setup/node_modules/.bin/create-librettocms" mcp configure --client cursor --apply
```

Use `--help` for options. Detection checks executable names on PATH and common profile directories. It is advisory because a profile can outlive an installation and some editors lack a shell launcher. A named client always targets the file below, even if discovery missed it.

| Client flag and setup reference | Target | Entry |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/mcp) `claude` | `.mcp.json` | `mcpServers.libretto` with HTTP type and URL |
| [Cursor](https://cursor.com/docs/context/mcp) `cursor` | `.cursor/mcp.json` | `mcpServers.libretto.url` |
| [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) `vscode` | `.vscode/mcp.json` | Editor-managed `servers.libretto` with HTTP type and URL |
| [Codex](https://developers.openai.com/codex/mcp/) `codex` | `.codex/config.toml` | `[mcp_servers.libretto]` with `url` in a trusted project |
| [Windsurf Classic](https://developers.cloudflare.com/agent-setup/devin/) `windsurf` | `~/.codeium/windsurf/mcp_config.json` | User-wide `mcpServers.libretto.serverUrl` |

Windsurf is the only user-wide target. Confirm the file location in Cascade before applying. [Cloudflare's remote MCP guide](https://developers.cloudflare.com/agents/model-context-protocol/guides/test-remote-mcp-server/) documents the legacy format. The [vendor's current setup](https://docs.windsurf.com/windsurf/cascade/mcp) covers Devin Desktop, which this command does not target.

The server is always `https://librettocms.com/api/mcp`. Restart or refresh the client, review any trust request and sign in through its browser prompt. This helper never launches a client, reads a credential store, supplies tokens or tests authorization. Remove only the new `libretto` entry to undo. Review project files before sharing them.

## File handling

Close other editors of the target while applying. Matching entries are unchanged. Existing files are checked again before replacement and new files are written with owner-only permissions on POSIX. The helper refuses linked targets, conflicting names and duplicate JSON keys. JSON must be strict. Codex accepts simple unquoted table names and single-line double-quoted strings, integers or booleans. Use the client's own configuration editor for JSON with comments or more complex TOML. Settings in other scopes are outside this check.

## Isolated tests

From the repository root run `node --test cli.test.mjs`. Each test uses a disposable home, working directory and PATH.
