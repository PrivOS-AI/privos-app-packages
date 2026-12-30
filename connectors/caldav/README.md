# Calendar (CalDAV) connector

Gives a room agent the calendars and task lists of any CalDAV account.

| Tool | Access | Confirm |
|---|---|---|
| `list_calendars`, `list_events`, `list_todos` | read | no |
| `create_event`, `update_event`, `delete_event`, `create_todo`, `update_todo`, `complete_todo`, `delete_todo` | write | yes, the user confirms each call |

- **Runtime:** `stdio-mcp` in the room sandbox. Wraps the OSS server
  [`caldav-mcp`](https://github.com/langmail/caldav-mcp) **3.1.1** from npm, license
  **MIT** (`LICENSE` in the tarball). The tarball sha256 is pinned in `connector.json` and
  checked before install; it is installed with `--ignore-scripts`, and every installed
  dependency's license is checked against the permissive allowlist.
- **Auth:** username plus app password; see [setup.md](setup.md). The password arrives as
  `CALDAV_PASSWORD` via `vault.env`.
- **Access levels:** `MCP_ACCESS` = `read-only`, `no-send` or `everything`.
- **Data use:** PrivOS does not train on or index calendar data; events are read on demand.

## Uninstall

Uninstall stops the server, removes the room MCP entry, revokes the vault binding and
deletes the stored password. Then delete the app password at the provider.
