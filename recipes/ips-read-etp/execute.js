const INPUT = {
  object_id: 0,
  expected_object_guid: null,
  max_depth: 5,
  max_nodes: 500,
  attr_page_size: 200,
  attr_max_pages: 5,
  comp_page_size: 200,
  comp_max_pages: 5,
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
  const expectedGuid =
    typeof input.expected_object_guid === "string" && input.expected_object_guid.trim()
      ? input.expected_object_guid.trim()
      : null;

  if (!Number.isInteger(input.object_id) || input.object_id <= 0) {
    return {
      status: "error",
      operation: "ips-read-etp",
      source: { object_id: input.object_id, expected_object_guid: expectedGuid, role: "techno", user: null },
      result: null,
      counts: { attributes_fetched: 0, attributes_total: 0, nodes_fetched: 0, max_depth: 0, max_nodes: 0 },
      limitations: ["object_id must be a positive integer"],
      write,
    };
  }

  const ips = tools["intermech-plm"] ?? tools.ips;
  if (!ips) {
    return {
      status: "error",
      operation: "ips-read-etp",
      source: { object_id: input.object_id, expected_object_guid: expectedGuid, role: "techno", user: null },
      result: null,
      counts: { attributes_fetched: 0, attributes_total: 0, nodes_fetched: 0, max_depth: 0, max_nodes: 0 },
      limitations: ['IPS MCP server not found in tools["intermech-plm"] or tools.ips'],
      write,
    };
  }

  const maxDepth = clamp(input.max_depth, 1, 20, 5);
  const maxNodes = clamp(input.max_nodes, 1, 5000, 500);
  const attrPageSize = clamp(input.attr_page_size, 1, 1000, 200);
  const attrMaxPages = clamp(input.attr_max_pages, 1, 50, 5);
  const compPageSize = clamp(input.comp_page_size, 1, 1000, 200);
  const compMaxPages = clamp(input.comp_max_pages, 1, 50, 5);

  if (typeof ips.ips_set_role === "function") {
    unwrap(await ips.ips_set_role({ role: "techno" }));
  } else {
    limitations.push("ips_set_role tool not exposed; verified current session user only");
  }
  const user = unwrap(await ips.ips_get_current_user({}));

  const rootObject = unwrap(await ips.ips_get_object({ object_id: input.object_id }));
  if (!rootObject || typeof rootObject !== "object" || Object.keys(rootObject).length === 0) {
    return {
      status: "error",
      operation: "ips-read-etp",
      source: { object_id: input.object_id, expected_object_guid: expectedGuid, role: "techno", user },
      result: null,
      counts: { attributes_fetched: 0, attributes_total: 0, nodes_fetched: 0, max_depth: maxDepth, max_nodes: maxNodes },
      limitations: [...limitations, "ips_get_object returned an empty object payload"],
      write,
    };
  }

  if (rootObject.objectID !== undefined && rootObject.objectID !== input.object_id) {
    return {
      status: "error",
      operation: "ips-read-etp",
      source: { object_id: input.object_id, expected_object_guid: expectedGuid, role: "techno", user },
      result: { root: { object: rootObject, attributes: [] }, structure: null },
      counts: { attributes_fetched: 0, attributes_total: 0, nodes_fetched: 0, max_depth: maxDepth, max_nodes: maxNodes },
      limitations: [
        ...limitations,
        `objectID mismatch: expected ${input.object_id}, got ${rootObject.objectID}`,
      ],
      write,
    };
  }

  if (expectedGuid !== null) {
    const actualGuid = typeof rootObject.objectGUID === "string" ? rootObject.objectGUID.trim() : "";
    if (!actualGuid || actualGuid.toLowerCase() !== expectedGuid.toLowerCase()) {
      return {
        status: "error",
        operation: "ips-read-etp",
        source: { object_id: input.object_id, expected_object_guid: expectedGuid, role: "techno", user },
        result: { root: { object: rootObject, attributes: [] }, structure: null },
        counts: { attributes_fetched: 0, attributes_total: 0, nodes_fetched: 0, max_depth: maxDepth, max_nodes: maxNodes },
        limitations: [
          ...limitations,
          `objectGUID mismatch: expected ${expectedGuid}, got ${actualGuid || "missing"}`,
        ],
        write,
      };
    }
  }

  let truncated = false;
  const attributes = [];
  let attrTotal = 0;

  for (let page = 1; page <= attrMaxPages; page += 1) {
    const resp = unwrap(
      await ips.ips_get_object_attributes({
        object_id: input.object_id,
        page,
        page_size: attrPageSize,
      })
    );
    const batch = Array.isArray(resp && resp.items) ? resp.items : [];
    if (Number.isInteger(resp && resp.total)) {
      attrTotal = resp.total;
    }
    for (const attr of batch) {
      const entry = {
        attributeId: attr.attributeId,
        attributeName: attr.attributeName ?? null,
        attributeType: attr.attributeType ?? null,
        values: Array.isArray(attr.values) ? attr.values : [],
      };
      if (attr.resolvedValues !== undefined) {
        entry.resolvedValues = attr.resolvedValues;
      }
      attributes.push(entry);
    }
    if (!resp || !resp.has_more) {
      break;
    }
    if (page === attrMaxPages) {
      truncated = true;
      limitations.push(
        `root attributes truncated at attr_max_pages=${attrMaxPages} (${attributes.length}/${attrTotal || "unknown"} fetched)`
      );
    }
  }

  const items = [];
  const byDepth = {};
  const byObjectType = {};
  const mode = maxDepth > 1 ? "tree" : "composition";

  if (mode === "tree") {
    const tree = unwrap(
      await ips.ips_get_composition_tree({
        project_version_id: input.object_id,
        max_depth: maxDepth,
        max_nodes: maxNodes,
      })
    );
    const treeItems = Array.isArray(tree && tree.items) ? tree.items : [];
    for (const node of treeItems) {
      const obj = (node && node.object) || {};
      const rel = (node && node.relation) || {};
      const depth = Number.isInteger(node && node.depth) ? node.depth : 1;
      const objTypeKey = obj.objectTypeName
        ? `${obj.objectType ?? "unknown"}:${obj.objectTypeName}`
        : String(obj.objectType ?? "unknown");

      inc(byDepth, String(depth));
      inc(byObjectType, objTypeKey);
      items.push({
        depth,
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
    if (items.length >= maxNodes) {
      truncated = true;
      limitations.push(`composition tree reached max_nodes=${maxNodes}; subtree may be truncated`);
    }
  } else {
    for (let page = 1; page <= compMaxPages; page += 1) {
      const resp = unwrap(
        await ips.ips_get_composition({
          project_version_id: input.object_id,
          page,
          page_size: compPageSize,
        })
      );
      const batch = Array.isArray(resp && resp.items) ? resp.items : [];
      for (const pair of batch) {
        const obj = (pair && pair.object) || {};
        const rel = (pair && pair.relation) || {};
        const objTypeKey = obj.objectTypeName
          ? `${obj.objectType ?? "unknown"}:${obj.objectTypeName}`
          : String(obj.objectType ?? "unknown");

        inc(byDepth, "1");
        inc(byObjectType, objTypeKey);
        items.push({
          depth: 1,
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
      if (page === compMaxPages) {
        truncated = true;
        limitations.push(
          `composition truncated at comp_max_pages=${compMaxPages} (${items.length}/${resp.total || "unknown"} fetched)`
        );
      }
    }
  }

  return {
    status: truncated ? "partial" : "ok",
    operation: "ips-read-etp",
    source: {
      object_id: input.object_id,
      expected_object_guid: expectedGuid,
      role: "techno",
      user,
    },
    result: {
      root: { object: rootObject, attributes },
      structure: {
        mode,
        items,
        by_depth: byDepth,
        by_object_type: byObjectType,
      },
    },
    counts: {
      attributes_fetched: attributes.length,
      attributes_total: attrTotal || attributes.length,
      nodes_fetched: items.length,
      max_depth: maxDepth,
      max_nodes: maxNodes,
    },
    limitations,
    write,
  };
}

run(INPUT);
