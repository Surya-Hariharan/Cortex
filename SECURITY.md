# Security policy

[Report a vulnerability](#report-a-vulnerability) · [Disclosure and fixes](#disclosure-and-fixes) · [Protect configuration and backups](#protect-configuration-and-backups)

## Report a vulnerability

Send a private report to the maintainer. [Email the maintainer](mailto:surya@cortex.app?subject=Cortex%20security%20report)

<details>
<summary>What to include in a report</summary>

- The affected version or commit and component.
- The expected behavior, observed behavior, and potential impact.
- Supporting details using redacted logs or test data.

</details>

Keep credentials, private documents, account identifiers, and undisclosed vulnerability details out of public issues.

## Disclosure and fixes

The active development branch is the target for fixes. Coordinate public disclosure with the maintainer so affected users can update.

## Protect configuration and backups

Use HTTPS for remote API access. Keep actual configuration files and Electron user data private, and safeguard the device key alongside any SQLite backup. [Desktop template](.env.example) · [Backend template](backend/.env.example)

For implementation controls, open findings, and deployment limits, see the [security review](backend/docs/SECURITY.md).
