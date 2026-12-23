# G-Dragon FURNITURE

A 3D startup / store-management simulation game about running a flat-pack
furniture store, expanding branches worldwide, managing staff, headquarters,
factory, delivery, promotions and celebrity endorsements.

- Client: React + TypeScript + Three.js (`client/`)
- Server actions: TypeScript (`server/src/actions.ts`)
- Database schema / migrations: Drizzle (`server/src/schema.ts`, `drizzle/`)

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 GDVIPS.

## Note on runtime dependency

This source was built for the Muse Spaces runtime and imports
`@hatch/space-sdk` (client query/action helpers and server action
definitions). That SDK is provided by the Muse runtime; running the game
outside Muse requires providing compatible replacements for those imports.
Other dependencies are public npm packages listed in `package.json`.
