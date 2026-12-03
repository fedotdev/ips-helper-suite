# ips-read-etp

## id
`ips-read-etp`

## purpose
Read a single technological process (ЕТП) in read-only `techno` role: verify `objectID` and optional `objectGUID`, fetch root card and attributes, and retrieve its bounded composition tree or flat composition.

## when_to_use
Use when analyzing an ETP (route, shops, operations, transitions, equipment, labor norms) from live IPS data using a verified `object_id` (and optional `expected_object_guid`).

## inputs
- `object_id` (integer, required): Root ETP `objectID`.
- `expected_object_guid` (string | null, optional, default `null`): Expected `objectGUID` for strict identity verification.
- `max_depth` (integer, optional, default `5`, clamped `1..20`): Tree recursion depth; when `1`, uses paginated `ips_get_composition`.
- `max_nodes` (integer, optional, default `500`, clamped `1..5000`): Maximum tree nodes for `ips_get_composition_tree`.
- `attr_page_size` (integer, optional, default `200`, clamped `1..1000`): Root attributes page size.
- `attr_max_pages` (integer, optional, default `5`, clamped `1..50`): Hard cap on root attribute pages.
- `comp_page_size` (integer, optional, default `200`, clamped `1..1000`): Flat composition page size (used when `max_depth === 1`).
- `comp_max_pages` (integer, optional, default `5`, clamped `1..50`): Hard cap on flat composition pages (used when `max_depth === 1`).

## preconditions
- Exact `object_id` (and `expected_object_guid` when provided by the user) — never guess IDs.
- Active IPS-MCP session where `techno` role has read access to the ETP.

## tools
Resolved via `const ips = tools["intermech-plm"] ?? tools.ips;` (legacy fallback `"ips"`):
- `ips.ips_set_role` (called with `{ role: "techno" }` when available)
- `ips.ips_get_current_user`
- `ips.ips_get_object`
- `ips.ips_get_object_attributes`
- `ips.ips_get_composition_tree` (when `max_depth > 1`)
- `ips.ips_get_composition` (when `max_depth === 1`)

## algorithm
1. Validate `object_id` is a positive integer and `ips` namespace is available; stop with `status: "error"` if invalid.
2. If `ips.ips_set_role` is present, call `ips.ips_set_role({ role: "techno" })`; then call `ips.ips_get_current_user({})`.
3. Call `ips.ips_get_object({ object_id })`.
4. Verify identity:
   - If `object.objectID` is present and differs from `input.object_id`, stop immediately with `status: "error"`.
   - If `expected_object_guid` is non-empty and does not match `object.objectGUID` (case-insensitive, trimmed), stop immediately with `status: "error"`.
5. Paginate root attributes via `ips.ips_get_object_attributes` up to `attr_max_pages`.
6. Read structure:
   - If `max_depth > 1`, call `ips.ips_get_composition_tree({ project_version_id: object_id, max_depth, max_nodes })` and flag truncation if `count >= max_nodes`.
   - If `max_depth === 1`, paginate `ips.ips_get_composition` up to `comp_max_pages` and flag truncation if `has_more` remains true.
7. Aggregate counts by depth and object type and return compact JSON.

## result_schema
```json
{
  "status": "ok | partial | error",
  "operation": "ips-read-etp",
  "source": {
    "object_id": 0,
    "expected_object_guid": null,
    "role": "techno",
    "user": {}
  },
  "result": {
    "root": {
      "object": {},
      "attributes": []
    },
    "structure": {
      "mode": "tree | composition",
      "items": [],
      "by_depth": {},
      "by_object_type": {}
    }
  },
  "counts": {
    "attributes_fetched": 0,
    "attributes_total": 0,
    "nodes_fetched": 0,
    "max_depth": 5,
    "max_nodes": 500
  },
  "limitations": [],
  "write": { "performed": false, "status": "not_applicable" }
}
```

## unknowns
- Child node attributes (e.g. operation times, equipment norms on inner nodes) are not fetched by this recipe; read specific child IDs with `ips-read-object` if needed.
- Reaching `max_nodes`, `max_depth`, or `*_max_pages` marks the result `partial` with explicit `limitations`.
- Identity mismatch (`objectID` or `expected_object_guid`) aborts immediately with `status: "error"`.

## write_policy
`read_only`

## retry_policy
- Never retry on identity mismatch (`objectID` / `objectGUID`) or HTTP 400/401/403/404.
- At most one manual re-run on transient transport failure; all calls are read-only and idempotent.

## version
`1.0.0`
