load('config.js');
function execute(input, page) {
    page = page || "1";
    let response = fetchList(input, page, 0);
    if (!response.ok) return Response.error("HTTP " + response.status);
    let raw = parseBooks(response.html(), ".list-group .list-group-item");
    let items = dedupeSeries(raw, input, page);
    return Response.success(items, raw.length ? String(parseInt(page) + 1) : null);
}
