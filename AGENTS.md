# Agent Guidelines

Bundle-specific rules for `@miorin/dsh-plugin-security-audit`, supplementing the enclosing workspace `AGENTS.md`,
`AGENTS.local.md`, `plugins/AGENTS.md`, and `.agents/skills/`.

## Documentation and locales

- Read [DESIGN.md](DESIGN.md) before changing product behavior, and index implementation notes
  and verification records in [docs/README.md](docs/README.md).
- Screenshots are defined in `scripts/shots.mts`; refresh them with `pnpm exec dsh-plugin-shots --write`.

## Build, check, and format

- On checkout, follow the [build and verification instructions](docs/README.md#本地安装与验证).
  Run `pnpm test`, `pnpm run check`, and `pnpm pack --dry-run --json` to verify.
