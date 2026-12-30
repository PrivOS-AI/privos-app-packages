# Connector tools

Pre-built PrivOS connectors live in `connectors/<slug>/`. This folder holds the tools that
check them. Both scripts are plain Node (22+), with no dependencies.

| File | What it does |
|---|---|
| `validate.mjs` | L0: checks every `connectors/*/connector.json` against the `privos-connector/v1` rules. Exit 1 on any failure, with a per-connector report. |
| `validate.test.mjs` | Breaks real packages on purpose and expects each rule to fire. |
| `selftest.mjs` | L1 and L2: live checks with a real credential. One JSON line per connector. |
| `pack.mjs` | Validates, then packs each wave-1 connector (or the slugs given) into a reproducible Marketplace connector archive `dist/connectors/<slug>-<version>.zip` with `connector.json` at the root, plus `index.json` (sha256, entries, runtime kind). CI uploads them as the `connector-archives` artifact; nothing is published. |
| `pack.test.mjs` | Packs the 15 wave-1 connectors, reads each archive back and checks reproducibility. |
| `relay-harness.ts` | Runs the **real** privos-sandbox `/vault-relay` route in front of an upstream. `selftest.mjs` starts it; you do not run it by hand. Generalised from privos-sandbox PR #512. |

## Package layout

```
connectors/<slug>/
  connector.json   manifest, schema privos-connector/v1
  setup.md         credential / BYO OAuth client setup (spec D.2 template)
  README.md        what it does, tools (read/write), data use, uninstall
  test.json        L2 fixtures: targets, tool args, credential env var NAME (never a value)
  <extra>/         optional code, e.g. http-rest/webhook/ or mcp-url/test-server/
```

### `connector.json` essentials

- `schema: "privos-connector/v1"`, `category: "Connectors"`, reverse-DNS `id`, semver `version`.
- `auth`: `type` (`pat`, `api_key`, `bearer`, `basic`, `header`, `query`, `oauth2`, `password`),
  `hosts[]` (bare hostnames + `pathPrefix`), `inject` (`Bearer {secret}`, `basic`, a header
  name with `{secret}`, or a query name with `{secret}`), `secureForm`, and `oauth2` with
  `byoClient: true`, `pkce: true` and `setupGuide`. Generic connectors whose host comes from
  the install form set `hostsFromInstall: true` and `runtime.url: "{install.url}"`.
- `runtime.kind`:
  - `remote-mcp`: vendor- or customer-hosted MCP over the vault relay. `url` must be covered by `auth.hosts`.
  - `stdio-mcp`: OSS server in the room sandbox. `package` = `{registry: "npm", name, version (exact), sha256 (tarball), license, command, args}`; `env` maps server env vars to install fields `{field}` and the vault secret `{secret}` (delivered by `vault.env`).
  - `container-mcp`: as stdio, run as a per-tenant container.
  - `relay-http`: no MCP server; each tool has `http: {method, path, body}` called through the relay.
- `runtime.wraps` = `{package, version, license}` for wrapped code. A license outside the
  allowlist (MIT, Apache-2.0, BSD-2/3-Clause, ISC, MPL-2.0) is accepted only when
  `runtime.hosting` is `vendor-hosted`.
- `tools[]`: every tool has `access: read|write`; every write tool has `confirm: true`. A
  generic MCP connector may use `toolsFromServer: {defaultAccess: "write", confirmWrites: true}` instead.
- `test: {read, write}` names one read and one write tool.
- `dataUse: {"training": false, "indexing": false}`.
- `uninstall`: `revokeVaultBinding: true`, `deleteTokens: true`, and `vendorRevokeUrl` (or `vendorRevokeNote`).
- `events[].verify`: `hmac-sha256` with a header, or `shared-secret`.

The validator also refuses secret-shaped values in any package file, literal values under
credential-named keys, and references to blocked code (taazkareem ClickUp,
salesforcecli/mcp, modelcontextprotocol/servers-archived, czlonkowski/n8n-mcp, any n8n-io
package or node).

## Test levels

| Level | Meaning | Tool |
|---|---|---|
| L0 | `validate.mjs` passes | `node connectors/_tools/validate.mjs [connectors/<slug>]` |
| L1 | Endpoint or binary is live: a remote MCP answers `initialize` with 401 + `WWW-Authenticate` (and RFC 9728 metadata when advertised), a bare 401 whose RFC 9728 metadata (path-inserted well-known URI, then host root) names an authorization server, or 200; a stdio package is packed at the exact pin, its sha256 matches, it installs with `--ignore-scripts`, every installed dependency has a permissive license, and `tools/list` contains the manifest tools | `selftest.mjs --l1-only` |
| L2 | Live read **and** write with a real credential through the relay (remote) or `vault.env` path (stdio) | `selftest.mjs` |

Verdicts: `PASS` (L0+L1+L2), `PASS-L1` (L2 needs a customer credential), `FAIL`.

```bash
# L0, offline, as in CI
node connectors/_tools/validate.mjs

# L1 + L2. PRIVOS_SANDBOX_DIR = a privos-sandbox develop checkout with node_modules installed;
# the credential is passed only through the env var test.json names.
GITHUB_TOKEN="$(gh auth token)" PRIVOS_SANDBOX_DIR=~/projects/privos-sandbox \
  node connectors/_tools/selftest.mjs connectors/github
```

How the credential travels:

- **Relay targets** (`via: "relay"`, the default): the harness encrypts the credential into
  an in-memory vault binding (host + path prefix + methods + template), issues a `pvr_`
  relay token, and the client sends only that token. This is the same route, encryption,
  SSRF guard and header hardening the tenant runs.
- **Direct targets** (`via: "direct"`): the test process injects the header itself, as a
  Room MCP secret header would. Use it only for loopback test servers, which the relay SSRF
  guard refuses by design.
- **stdio**: the credential is put in the server process env, as `vault.env` does.

Every output line is scrubbed of the credential value.

## `test.json`

```jsonc
{
  "credentialEnv": "GITHUB_TOKEN",          // env var NAME; a target may override it
  "vars": { "testRepo": "connector-sandbox" },// fills {placeholders} in args/urls
  "targets": [{
    "label": "github-mcp-via-relay",
    "via": "relay",                          // relay | direct (remote-mcp, relay-http)
    "url": "https://...",                    // remote-mcp; defaults to runtime.url
    "baseUrl": "https://api.example.com/",   // relay-http
    "pathPrefix": "/repos/...",              // binding prefix; defaults to the URL path
    "headers": { "X-MCP-Toolsets": "issues" },
    "config": { "imapHost": "..." },         // stdio: fills runtime.env {fields}
    "passEnv": ["NODE_EXTRA_CA_CERTS"],      // stdio: test-only env passthrough
    "expectTools": ["list_issues"],          // tools that must be listed; defaults to manifest tools
    "serve": { "command": "node", "args": ["test-server/server.mjs"], "readyUrl": "http://127.0.0.1:8765/...", "passCredentialAs": "TEST_MCP_TOKEN" },
    "read":  { "tool": "list_issues", "args": {...}, "capture": { "id": "id: (\\S+)" } },
    "write": { "tool": "add_issue_comment", "args": { "issue": "{id}" } },
    "checks": [{ "label": "unit tests", "command": "node", "args": ["--test", "x.test.mjs"] }]
  }]
}
```

`capture` takes regex group 1 from the read result and makes it a `{var}` for the write
call. It works for direct and stdio targets; relay targets use fixed args.

## Adding a connector (lots 2 and 3)

1. `mkdir connectors/<slug>` and write the four files. Copy the closest existing package:
   `github` for a vendor-hosted remote MCP (lot 2), `imap-smtp` or `caldav` for a pinned
   OSS stdio server (Microsoft 365, Trello), `http-rest` for a REST-only API, `mcp-url` for
   a test server pattern.
2. For an OSS server: pin the exact version, put the tarball sha256 in `runtime.package.sha256`
   (`npm pack <name>@<version> && sha256sum *.tgz`), and copy the license from the
   package's own LICENSE file.
3. `node connectors/_tools/validate.mjs connectors/<slug>` until it passes.
4. Run `selftest.mjs` with a real credential and paste its JSON line into the lot report.
   Without a credential, run `--l1-only` and report `PASS-L1` with the credential needed.

No edits to these tools should be needed. If a connector truly needs a new rule or
runtime, change `validate.mjs` and add a case to `validate.test.mjs` in the same commit.
