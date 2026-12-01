# Changelog

## Unreleased

### Changed

- Split the desktop frontend and cloud backend into independent packages with separate CI jobs.
- Rewrote setup, architecture, API, database, and security documentation around the current implementation.
- Updated dependencies identified by the npm security audit.

### Fixed

- Preserve concurrent sync edits as conflict copies, including edits that arrive while a push is in flight.
- Check organization membership privileges and bind invitation responses to the intended confirmed account.
- Allow offline PDF import, terminate PDF chunking, and limit file size.
- Open the desktop window before optional model initialization and start LAN discovery through the consent setting.
- Preserve an unreadable encryption key for recovery.

See the [security audit](backend/docs/SECURITY.md) for remaining findings.
