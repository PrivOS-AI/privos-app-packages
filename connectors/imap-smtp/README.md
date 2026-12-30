# Email (IMAP / SMTP) connector

Gives a room agent a mailbox on any IMAP server: search, read, threads, attachments,
drafts, flags, move/archive/trash, and send/reply/forward through the account's SMTP
server.

| Tool | Access | Confirm |
|---|---|---|
| `search_emails`, `get_email`, `preview_email`, `get_thread`, `list_drafts`, `get_draft`, `download_attachment`, `download_email` | read | no |
| `create_draft`, `update_draft`, `delete_draft`, `upload_attachments`, `mark_emails`, `archive_emails`, `move_emails`, `trash_emails`, `unsubscribe_from_list`, `send_draft`, `reply_to_message`, `forward_message` | write | yes, the user confirms each call |

- **Runtime:** `stdio-mcp` in the room sandbox. Wraps the OSS server
  [`imap-mcp`](https://github.com/langmail/imap-mcp) **5.0.2** from npm, license
  **MIT OR Apache-2.0** (both `LICENSE-MIT` and `LICENSE-APACHE` ship in the tarball).
  The tarball sha256 is pinned in `connector.json` and checked before install; it is
  installed with `--ignore-scripts`, and every installed dependency's license is checked
  against the permissive allowlist.
- **Auth:** mailbox username plus app password; see [setup.md](setup.md). The password
  arrives as `IMAP_PASSWORD` via `vault.env`.
- **Access levels:** `MCP_ACCESS` = `read-only`, `no-send` or `everything` (set at install).
- **Data use:** PrivOS does not train on or index mail. Mail is fetched on demand for the
  agent's current task and is not copied elsewhere by the connector.

## Uninstall

Uninstall stops the server, removes the room MCP entry, revokes the vault binding and
deletes the stored password. Then delete the app password at the mail provider.
