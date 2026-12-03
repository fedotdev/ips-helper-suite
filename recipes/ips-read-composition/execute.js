const INPUT = {
  project_version_id: 0,
  relation_type_id: null,
  part_type_ids: null,
  page_size: 200,
  max_pages: 10,
};

function unwrap(res) {
  if (typeof res === "string") {
    try { return JSON.parse(res); } catch { return { raw: res }; }
  }
  if (res && Array.isArray(res.content)) {
    const first = res.content.find((c) => c && c.type === "text" && typeof c.text === "string");
    if (first) {
      try { return JSON.parse(first.text); } catch { return { raw: first.text }; }
    }
  }
  return res;
}

function clamp(value, min, max, fallback) {
  const n = Number.isInteger(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

function inc(map, key) {
  map[key] = (map[key] || 0) + 1;
}

async function run(input) {
  const write = { performed: false, status: "not_applicable" };
  const limitations = [];

  if (!Number.isInteger(input.project_version_id) || input.project_version_id <= 0) {
    return {
      status: "error",
      operation: "ips-read-composition",
      source: {
        project_version_id: input.project_version_id,
        tool: null,
        relation_type_id: input.relation_type_id ?? null,
        part_type_ids: input.part_type_ids ?? null,
      },
      result: null,
      counts: { items_fetched: 0, items_total: 0, pages_fetched: 0, max_pages: 0 },
      limitations: ["project_version_id must be a positive integer"],
      write,
    };
  }

  const ips = tools["intermech-plm"] ?? tools.ips;
  if (!ips) {
    return {
      status: "error",
      operation: "ips-read-composition",
      source: {
        project_version_id: input.project_version_id,
        tool: null,
        relation_type_id: input.relation_type_id ?? null,
        part_type_ids: input.part_type_ids ?? null,
      },
      result: null,
      counts: { items_fetched: 0, items_total: 0, pages_fetched: 0, max_pages: 0 },
      limitations: ['IPS MCP server not found in tools["intermech-plm"] or tools.ips'],
      write,
    };
  }

  const pageSize = clamp(input.page_size, 1, 1000, 200);
  const maxPages = clamp(input.max_pages, 1, 50, 10);
  const hasRelFilter = Number.isInteger(input.relation_type_id) && input.relation_type_id >= 0;
  const partTypeIds = Array.isArray(input.part_type_ids)
    ? input.part_type_ids.filter((id) => Number.isInteger(id) && id >= 0)
    : [];
  const useFiltered = hasRelFilter || partTypeIds.length > 0;
  const toolName = useFiltered ? "ips_get_composition_filtered" : "ips_get_composition";

  const items = [];
  const byObjectType = {};
  const byRelationType = {};
  let total = 0;
  let pagesFetched = 0;
  let truncated = false;

  for (let page = 1; page <= maxPages; page += 1) {
    const args = {
      project_version_id: input.project_version_id,
      page,
      page_size: pageSize,
    };
    if (useFiltered) {
      if (hasRelFilter) {
        args.relation_type_id = input.relation_type_id;
      }
      if (partTypeIds.length > 0) {
        args.part_type_ids = partTypeIds;
      }
    }

    const resp = unwrap(
      useFiltered
        ? await ips.ips_get_composition_filtered(args)
        : await ips.ips_get_composition(args)
    );
    pagesFetched += 1;

    const batch = Array.isArray(resp && resp.items) ? resp.items : [];
    if (Number.isInteger(resp && resp.total)) {
      total = resp.total;
    }

    for (const pair of batch) {
      const obj = (pair && pair.object) || {};
      const rel = (pair && pair.relation) || {};
      const objTypeKey = obj.objectTypeName
        ? `${obj.objectType ?? "unknown"}:${obj.objectTypeName}`
        : String(obj.objectType ?? "unknown");
      const relTypeKey = rel.relationTypeName
        ? `${rel.relationType ?? "unknown"}:${rel.relationTypeName}`
        : String(rel.relationType ?? "unknown");

      inc(byObjectType, objTypeKey);
      inc(byRelationType, relTypeKey);

      items.push({
        objectID: obj.objectID ?? null,
        objectGUID: obj.objectGUID ?? null,
        objectType: obj.objectType ?? null,
        objectTypeName: obj.objectTypeName ?? null,
        caption: obj.caption ?? null,
        relationID: rel.relationID ?? null,
        relationType: rel.relationType ?? null,
        relationTypeName: rel.relationTypeName ?? null,
      });
    }

    if (!resp || !resp.has_more) {
      break;
    }
    if (page === maxPages) {
      truncated = true;
      limitations.push(
        `composition truncated at max_pages=${maxPages} (${items.length}/${total || "unknown"} fetched)`
      );
    }
  }

  return {
    status: truncated ? "partial" : "ok",
    operation: "ips-read-composition",
    source: {
      project_version_id: input.project_version_id,
      tool: toolName,
      relation_type_id: hasRelFilter ? input.relation_type_id : null,
      part_type_ids: partTypeIds.length > 0 ? partTypeIds : null,
    },
    result: {
      items,
      by_object_type: byObjectType,
      by_relation_type: byRelationType,
    },
    counts: {
      items_fetched: items.length,
      items_total: total || items.length,
      pages_fetched: pagesFetched,
      max_pages: maxPages,
    },
    limitations,
    write,
  };
}

run(INPUT);
