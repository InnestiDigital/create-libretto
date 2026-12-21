# create-libretto

Connect a coding client to Libretto’s remote MCP server. The helper uses Node.js 22.13 or later and makes no network requests. It has no runtime dependencies.

**Install only from the Innesti Digital release archive.** The npm registry package named `create-libretto` belongs to another project. Use the full path to the executable below to select this helper.

Download the [release archive and checksum](https://github.com/InnestiDigital/create-libretto/releases/tag/v0.1.0) into one folder. From that folder, verify the archive. Keep the tool outside your project.

```sh
shasum -a 256 -c SHA256SUMS
npm install --prefix "$HOME/.local/libretto-setup" --offline --ignore-scripts --no-audit --no-fund ./create-libretto-0.1.0.tgz
```

Run from the target project's root. Preview the targets, inspect one client, then explicitly opt in to adding the server.

```sh
"$HOME/.local/libretto-setup/node_modules/.bin/create-libretto" mcp configure
"$HOME/.local/libretto-setup/node_modules/.bin/create-libretto" mcp configure --client cursor
"$HOME/.local/libretto-setup/node_modules/.bin/create-libretto" mcp configure --client cursor --apply
```

The packaged command is `create-libretto mcp configure`. Use `--help` for options. Detection checks executable names on PATH and common profile directories. It is advisory because a profile can outlive an installation and some editors lack a shell launcher. A named client always targets the file below, even if discovery missed it.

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
