const INPUT = {
  object_id: 0,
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

async function run(input) {
  const write = { performed: false, status: "not_applicable" };
  const limitations = [];

  if (!Number.isInteger(input.object_id) || input.object_id <= 0) {
    return {
      status: "error",
      operation: "ips-read-object",
      source: { object_id: input.object_id },
      result: null,
      counts: { attributes_fetched: 0, attributes_total: 0, pages_fetched: 0, max_pages: 0 },
      limitations: ["object_id must be a positive integer"],
      write,
    };
  }

  const ips = tools["intermech-plm"] ?? tools.ips;
  if (!ips) {
    return {
      status: "error",
      operation: "ips-read-object",
      source: { object_id: input.object_id },
      result: null,
      counts: { attributes_fetched: 0, attributes_total: 0, pages_fetched: 0, max_pages: 0 },
      limitations: ['IPS MCP server not found in tools["intermech-plm"] or tools.ips'],
      write,
    };
  }

  const pageSize = clamp(input.page_size, 1, 1000, 200);
  const maxPages = clamp(input.max_pages, 1, 50, 10);

  const object = unwrap(await ips.ips_get_object({ object_id: input.object_id }));
  if (!object || typeof object !== "object" || Object.keys(object).length === 0) {
    limitations.push("ips_get_object returned an empty object payload");
  }

  const attributes = [];
  let total = 0;
  let pagesFetched = 0;
  let truncated = false;

  for (let page = 1; page <= maxPages; page += 1) {
    const resp = unwrap(
      await ips.ips_get_object_attributes({
        object_id: input.object_id,
        page,
        page_size: pageSize,
      })
    );
    pagesFetched += 1;
    const items = Array.isArray(resp && resp.items) ? resp.items : [];
    if (Number.isInteger(resp && resp.total)) {
      total = resp.total;
    }
    for (const attr of items) {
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
    if (page === maxPages) {
      truncated = true;
      limitations.push(
        `attributes truncated at max_pages=${maxPages} (${attributes.length}/${total || "unknown"} fetched)`
      );
    }
  }

  return {
    status: truncated ? "partial" : "ok",
    operation: "ips-read-object",
    source: { object_id: input.object_id },
    result: { object, attributes },
    counts: {
      attributes_fetched: attributes.length,
      attributes_total: total || attributes.length,
      pages_fetched: pagesFetched,
      max_pages: maxPages,
    },
    limitations,
    write,
  };
}

run(INPUT);
