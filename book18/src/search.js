load('config.js');
function execute(key, page) {
    page = page || "1";
    let response = fetchList("/node/index?q=" + encodeURIComponent(key), page, 0);
    if (!response.ok) return Response.error("HTTP " + response.status);
    let raw = parseBooks(response.html(), ".list-group .list-group-item");
    let items = dedupeSeries(raw, "q:" + key, page);
    return Response.success(items, raw.length ? String(parseInt(page) + 1) : null);
}
