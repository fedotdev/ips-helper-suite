# ips-read-composition

## id
`ips-read-composition`

## purpose
Fetch the paginated direct composition of an IPS object (optionally filtered by relation type or part types), aggregate local counts by object/relation type, and explicitly flag truncation.

## when_to_use
Use when inspecting flat direct children of an object (assembly, route, ETP node, or folder) and you want bounded pagination with local counts instead of raw unaggregated pages.

## inputs
- `project_version_id` (integer, required): IPS object version ID (`objectID`).
- `relation_type_id` (integer | null, optional, default `null`): Filter by numeric relation type ID (`>= 0`).
- `part_type_ids` (integer[] | null, optional, default `null`): Filter by numeric part object type IDs (`>= 0`).
- `page_size` (integer, optional, default `200`, clamped `1..1000`): Items per page.
- `max_pages` (integer, optional, default `10`, clamped `1..50`): Hard upper bound on pagination calls.

## preconditions
- Valid `project_version_id` provided by the user or a prior verified IPS call.
- Active IPS-MCP session with read permission for the target object.

## tools
Resolved via `const ips = tools["intermech-plm"] ?? tools.ips;` (legacy fallback `"ips"`):
- `ips.ips_get_composition` (when no filter is provided)
- `ips.ips_get_composition_filtered` (when `relation_type_id` or non-empty `part_type_ids` is provided)

## algorithm
1. Validate `project_version_id` is a positive integer; stop with `status: "error"` if invalid.
2. Select `ips_get_composition_filtered` if `relation_type_id !== null` or `part_type_ids` is a non-empty array; otherwise select `ips_get_composition`.
3. Loop `page = 1..max_pages`, passing `page` and `page_size`.
4. Normalize each pair into compact fields (`objectID`, `objectGUID`, `objectType`, `objectTypeName`, `caption`, `relationID`, `relationType`, `relationTypeName`) and increment local `by_object_type` and `by_relation_type` counters.
5. Stop when `has_more` is false. If `has_more` is still true at `max_pages`, set `status: "partial"` and record truncation in `limitations`.

## result_schema
```json
{
  "status": "ok | partial | error",
  "operation": "ips-read-composition",
  "source": {
    "project_version_id": 0,
    "tool": "ips_get_composition | ips_get_composition_filtered",
    "relation_type_id": null,
    "part_type_ids": null
  },
  "result": {
    "items": [
      {
        "objectID": 0,
        "objectGUID": null,
        "objectType": 0,
        "objectTypeName": null,
        "caption": null,
        "relationID": 0,
        "relationType": 0,
        "relationTypeName": null
      }
    ],
    "by_object_type": {},
    "by_relation_type": {}
  },
  "counts": {
    "items_fetched": 0,
    "items_total": 0,
    "pages_fetched": 0,
    "max_pages": 10
  },
  "limitations": [],
  "write": { "performed": false, "status": "not_applicable" }
}
```

## unknowns
- Empty composition does not prove an object has no linked items via attributes or non-composition relations.
- Items beyond `max_pages * page_size` are omitted and flagged in `limitations`.
- Deeper nesting is not traversed (use `ips-read-etp` or `ips_get_composition_tree` for multi-level trees).

## write_policy
`read_only`

## retry_policy
- Do not retry on HTTP 400, 401, 403, or 404.
- At most one manual re-run on transient transport failure; all calls are read-only and idempotent.

## version
`1.0.0`
