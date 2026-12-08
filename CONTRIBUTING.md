# Contributing

## Commit conventions

This project uses [Conventional Commits](https://www.conventionalcommits.org/).
Pull requests are squash-merged, so the **pull request title** becomes the
commit message on `main`. CI checks that the title follows the format:

```
<type>[(optional scope)][!]: <description>
```

### Types

| Type       | Use for                                                   | Release impact |
| ---------- | --------------------------------------------------------- | -------------- |
| `feat`     | A new input, output or user-visible behavior              | minor          |
| `fix`      | A bug fix, including security fixes (`fix(security): …`) | patch          |
| `docs`     | Documentation only                                        | none           |
| `test`     | Adding or updating tests                                  | none           |
| `refactor` | Code change that neither fixes a bug nor adds a feature   | none           |
| `build`    | Build tooling, bundling, `dist/` rebuilds                 | none           |
| `ci`       | GitHub workflows and CI configuration                     | none           |
| `revert`   | Reverting a previous commit                               | none           |
| `chore`    | Anything else, such as dependency updates                 | none           |

Append `!` after the type (for example `feat!: …`) or add a `BREAKING CHANGE:`
footer for changes that are not backwards compatible (major).

### Examples

```
feat: add input to skip the checksum verification
fix(security): reject untrusted checksum URLs
docs: describe the pr-message-template input
chore(deps): bump nock from 14.0.15 to 14.0.17
```

Dependabot is configured to prefix its commits with `chore(deps)`.

### Commit message body

Use a single descriptive sentence as the description, followed by a bullet
list of the notable changes in the body when the change needs more context.

## Development

Before opening a pull request, run:

```
npm run all
```

The bundled action in `dist/` is committed, so rebuild it (`npm run pack`)
whenever the source changes. CI fails if `dist/` is out of date.
