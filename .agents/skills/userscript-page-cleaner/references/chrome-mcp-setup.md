# Chrome DevTools MCP setup (Windows)

1. Plugin `chrome-devtools-plugin` only ships skills; the MCP server must be added to `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx.cmd",
      "args": ["-y", "chrome-devtools-mcp@latest", "--autoConnect"]
    }
  }
}
```
2. Pre-warm: `npx.cmd -y chrome-devtools-mcp@latest --help` (use proxy `127.0.0.1:7893` if the network fails). Valid flag is `--autoConnect`.
3. User opens `chrome://inspect/#remote-debugging` and enables it (Chrome 144+). A `DevToolsActivePort` file appears in the profile dir.
4. User refreshes the server in Antigravity: Additional Options (...) > MCP Servers. Config edits are not hot-loaded.
5. Edge: add `"--userDataDir", "C:\\Users\\<user>\\AppData\\Local\\Microsoft\\Edge\\User Data"` (two separate args) and use `edge://inspect/#remote-debugging`.
6. Check `list_pages`; "Could not find DevToolsActivePort" means remote debugging is not enabled for that browser or the server was not restarted.
