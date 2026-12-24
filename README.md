# xema-licensing

Source of truth for the license files (`LICENSE`, `NOTICE`, file headers) of every
Xema repository, with tooling that renders them and fails CI on drift.

## When to use it

Use it to onboard a repository to a license, change a license template, or check
that every repository carries the right legal files and package licenses.

## Contents

| Path | Purpose |
|---|---|
| `repos.manifest.json` | Machine-read list of governed repositories, each with a `license` (`platform`, `apache` or `unresolved`) and, where it publishes packages a biome author installs, `developer_packages` |
| `templates/` | License, notice and header templates |
| `package-license-exceptions.json` | Documented exceptions to the package-license rule |
| `CHANGE-DATES.md` | How the Change Dates of versions already published under BSL are derived |

`unresolved` is a pending decision, not a license: it blocks rendering.

## Licenses

| License | Template | Covers |
|---|---|---|
| Xema Platform License | `templates/platform/` | Images, services, web app, operator, deployment files, and the LICENSE file of private repositories |
| Xema Developer Package License | `templates/developer-package/` | The packages and the CLI a biome author installs, listed in `developer_packages` |
| Xema Source Code Agreement | `templates/source-agreement/` | A source release handed to one customer who signs it; rendered into no repository |
| Apache-2.0 | `templates/apache-2.0/` | The public repositories |

Versions already published keep the terms they were published under, Apache-2.0
included. The `licensor` and `contact` fields of the manifest fill the texts.

## Usage

```bash
# Render legal files; --only limits the write to named repositories; archived ones are skipped
node tools/sync-licenses.mjs --workspace-root <workspace> --only <repo>,<repo>
```

`<workspace>` is the directory containing the governed repositories. `pnpm sync` wraps the script.

## Links

- [xema.dev](https://xema.dev)
- [Contributing](CONTRIBUTING.md) &middot; [Trademarks](TRADEMARKS.md)

## License

Apache-2.0. See [LICENSE](LICENSE).
