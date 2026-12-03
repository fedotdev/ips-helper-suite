# IPS Code Mode Recipes

Repeatable, read-only JavaScript workflows executed inside OpenCode's built-in Code Mode `execute` tool against `tools["intermech-plm"]` (with fallback to legacy `tools.ips`).

## How to Run in Code Mode

1. Pick a recipe directory under `recipes/<recipe-id>/`.
2. Read `recipe.md` for preconditions, inputs, and output schema.
3. Copy `execute.js`, fill in the top-level `const INPUT = { ... };` block, and pass the plain JavaScript directly to OpenCode `execute`:
   - Plain JS only — no markdown code fences, no JSON wrapper.
   - No `import` / `export`, no `require(...)`, no filesystem access (`fs`), no `setTimeout` or other timers.
   - Resolves the MCP namespace via `const ips = tools["intermech-plm"] ?? tools.ips;` and calls MCP tools as `await ips.<tool_name>({ ... })`.
   - Final top-level expression (`run(INPUT)`) returns a compact normalized JSON object.

## Recipe Contract (`recipe.md`)

Every recipe directory contains `recipe.md` and `execute.js`. `recipe.md` defines these 12 fields:

| Field | Description |
|-------|-------------|
| `id` | Unique kebab-case recipe identifier matching the directory name. |
| `purpose` | Single-sentence summary of what the recipe reads or computes. |
| `when_to_use` | Concrete situations where this recipe should be chosen over ad-hoc tool calls. |
| `inputs` | Parameters in `INPUT`, types, defaults, and hard bounds. |
| `preconditions` | Required IPS role, identifiers, or session state before running. |
| `tools` | Exact `ips_*` tools invoked via `tools["intermech-plm"]` (fallback `tools.ips`). |
| `algorithm` | Ordered execution steps, pagination/tree bounds, and stop conditions. |
| `result_schema` | Normalized JSON output shape (`status`, `operation`, `source`, `result`, `counts`, `limitations`, `write`). |
| `unknowns` | Conditions that must be reported as `limitations` or `partial`/`error` rather than guessed. |
| `write_policy` | `read_only` (no mutating or prepare/commit tools allowed). |
| `retry_policy` | Retry rules (read-only idempotent calls may retry once on transient network errors; never retry 401/403/404 or identity mismatch). |
| `version` | Semver version of the recipe contract. |

## Available MVP Recipes (Read-Only)

- `ips-read-object` — Object card (`ips_get_object`) + bounded paginated attributes (`ips_get_object_attributes`).
- `ips-read-composition` — Paginated composition (`ips_get_composition` or `ips_get_composition_filtered`) with local type counts and truncation flags.
- `ips-read-etp` — Techno role check/switch, `objectID` + optional `objectGUID` verification, root card/attributes, and bounded ETP composition tree or flat composition.
