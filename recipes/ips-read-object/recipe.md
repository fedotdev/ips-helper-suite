# ips-read-object

## id
`ips-read-object`

## purpose
Fetch an IPS object card and its paginated attribute values within an explicit page cap, returning a compact normalized JSON summary.

## when_to_use
Use when you have a known `object_id` and need both the object card (`ObjectDto`) and its attribute values without flooding context with raw unpaged responses.

## inputs
- `object_id` (integer, required): IPS object version ID (`objectID`).
- `page_size` (integer, optional, default `200`, clamped `1..1000`): Attributes per page.
- `max_pages` (integer, optional, default `10`, clamped `1..50`): Hard upper bound on attribute pagination calls.

## preconditions
- Valid `object_id` provided by the user or a prior verified IPS call (do not guess IDs).
- Active IPS-MCP session with read permission for the target object.

## tools
Resolved via `const ips = tools["intermech-plm"] ?? tools.ips;` (legacy fallback `"ips"`):
- `ips.ips_get_object`
- `ips.ips_get_object_attributes`

## algorithm
1. Validate `object_id` is a safe integer and `ips` namespace is available; stop immediately with `status: "error"` if invalid.
2. Call `ips.ips_get_object({ object_id })`.
3. Loop `page = 1..max_pages` calling `ips.ips_get_object_attributes({ object_id, page, page_size })`.
4. Append normalized attribute entries (`attributeId`, `attributeName`, `attributeType`, `values`, and `resolvedValues` when present) until `has_more` is false or `max_pages` is reached.
5. If `has_more` is still true after `max_pages`, set `status: "partial"` and record the truncation in `limitations`.

## result_schema
```json
{
  "status": "ok | partial | error",
  "operation": "ips-read-object",
  "source": { "object_id": 0 },
  "result": {
    "object": {},
    "attributes": [
      {
        "attributeId": 0,
        "attributeName": "",
        "attributeType": "",
        "values": []
      }
    ]
  },
  "counts": {
    "attributes_fetched": 0,
    "attributes_total": 0,
    "pages_fetched": 0,
    "max_pages": 10
  },
  "limitations": [],
  "write": { "performed": false, "status": "not_applicable" }
}
```

## unknowns
- Attributes beyond `max_pages * page_size` are not fetched and must be treated as truncated, not absent.
- Empty `object` or 401/403/404 errors stop execution; do not infer missing fields.
- Mojibake or unresolved `ftObjectLink` values are preserved as-is without guessing.

## write_policy
`read_only`

## retry_policy
- Do not retry on HTTP 400, 401, 403, or 404.
- At most one manual re-run on transient transport failure; all calls are read-only and idempotent.

## version
`1.0.0`
