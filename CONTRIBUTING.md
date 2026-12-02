# Contributing to Cortex

[Propose a change](#propose-a-change) · [Find the code](#find-the-code) · [Prepare a pull request](#prepare-a-pull-request)

## Propose a change

1. Open or claim an issue. Describe the user outcome, acceptance criteria, and offline behavior where relevant. [GitHub issues](https://github.com/Surya-Hariharan/Cortex/issues)
2. Branch from `main` with a descriptive name such as `325-fix-page-sync`.
3. For changes spanning both packages, agree on the API request, response, and error behavior in the issue.

## Find the code

| Area | Location and conventions |
| --- | --- |
| React | [Renderer](frontend/src/renderer/) with PascalCase components and `useSomething.js` hooks |
| Electron | [Main process](frontend/src/main/) with camelCase services exposed through preload |
| Cloud API | [Backend source](backend/src/) with `domain.layer.js` files and kebab-case compound domains |
| Migrations | [Migration directory](backend/src/db/migrations/) with sequential `NNN_description.sql` names |
| Tests | [Desktop tests](frontend/tests/) and [backend tests](backend/tests/) with `behavior.test.cjs` names |

## Prepare a pull request

| If you changed… | Run from the repository root |
| --- | --- |
| The desktop app | `npm run test:frontend` and `npm run build` |
| The cloud API | `npm run test:backend` |
| Both packages | `npm test` and `npm run build` |

- [ ] Link the issue and explain the user-visible change.
- [ ] Record the commands you ran and their results.
- [ ] Call out changes to configuration, migrations, and offline behavior where relevant.
- [ ] Review the acceptance criteria and CI results before merging.

<details>
<summary>Choose a manual check</summary>

Use the [verification guide](backend/docs/TESTING.md) for a cold desktop start, renderer checks, or cloud integration tests.

</details>

Follow the [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately using the [security policy](SECURITY.md).
