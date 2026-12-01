# Security policy

Report vulnerabilities privately to [surya@cortex.app](mailto:surya@cortex.app). Include the affected version or commit, component, expected behavior, and impact. Share redacted logs or test data. Keep credentials, private documents, account identifiers, and undisclosed vulnerability details out of public issues.

The active development branch is the target for fixes. Coordinate public disclosure with the maintainer so affected users can update.

Use the [desktop template](.env.example) and [backend template](backend/.env.example) to set up your environment. Keep actual configuration files and desktop user data private. Use HTTPS for the remote API and safeguard the device key with any SQLite backup.

See the [security model and audit findings](backend/docs/SECURITY.md) for controls, limitations, and deployment risks.
