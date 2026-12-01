# Contributing to Cortex

## From issue to pull request

1. Open or claim a [GitHub issue](https://github.com/Surya-Hariharan/Cortex/issues). Describe the user outcome, acceptance criteria, and offline behavior where relevant.
2. Branch from `main`. Use a descriptive name such as `325-fix-page-sync`. For changes spanning both packages, agree on the API request, response, and errors in the issue.
3. Open a focused pull request linked to the issue. Include verification results and any setup, migration, or behavior changes.
4. Review the acceptance criteria and CI results before merging.

## Naming and ownership

| Area | Location and convention |
| --- | --- |
| React | `frontend/src/renderer/`, PascalCase components and `useSomething.js` hooks |
| Electron | `frontend/src/main/`, camelCase services exposed to React through preload |
| Cloud API | `backend/src/`, `domain.layer.js` with kebab-case compound domains |
| Migrations | `backend/src/db/migrations/`, sequential `NNN_description.sql` names |
| Tests | Each package's `tests/` folder, `behavior.test.cjs` names |

Run `npm run test:frontend` and `npm run build` for desktop changes. Run `npm run test:backend` for API changes. Use `npm test` for changes that cross the boundary. See the [verification guide](backend/docs/TESTING.md) for live tests.

Follow the [code of conduct](CODE_OF_CONDUCT.md). Report potential vulnerabilities through the [security policy](SECURITY.md).
