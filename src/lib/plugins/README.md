# NEXORA-1 Plugin SDK

Build extensions for **NEXORA** using a typed, permission-gated manifest.

## Security Model
- **Default Deny-All:** Every plugin starts with zero granted capabilities. Users must explicitly approve each declared permission before `hasPluginPermission()` returns `true`.
- **No Arbitrary Shell:** Plugins cannot execute host shell commands.
- **Origin Labeling:** Every plugin declares `origin: "nexora" | "third_party"`.

## Supported Permissions
| Permission | Scope |
|---|---|
| `read:chat` | Read active conversation messages when invoked |
| `read:docs` | Search uploaded Knowledge Base documents |
| `net:fetch` | Outbound HTTPS requests to the declared endpoint |
| `workspace:write` | Write files inside the sandboxed App Builder workspace |

## Example Manifest
```json
{
  "id": "acme-docs-helper",
  "name": "Acme Docs Helper",
  "version": "1.0.0",
  "description": "Searches Acme technical documentation inside NEXORA.",
  "origin": "third_party",
  "endpoint": "https://plugins.example.com/nexora/mcp",
  "permissions": ["net:fetch"]
}
```
