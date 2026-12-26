load('config.js');
// query: full list URL (home/genre), a tag query (detail chips),
// or free text typed by the user. page: next-page cursor URL from parseList.
function execute(query, page) {
    query = query ? String(query) : "";
    page = page ? String(page) : "";
    let url;
    if (page && page.indexOf("http") === 0) {
        url = normalizeUrl(page);
    } else if (query.indexOf("http") === 0 || query.charAt(0) === "/") {
        url = normalizeUrl(query);
    } else {
        let q = query.trim();
        if (q && q.indexOf("language:") === -1) q = q + " " + CHINESE;
        if (!q) q = CHINESE;
        url = listUrl(CATS_DMM, q);
    }
    let response = fetch(url, { timeout: 30000 });
    if (!response.ok) return Response.error("HTTP " + response.status + " - thử lại sau");
    let doc = response.html();
    let parsed = parseList(doc);
    if (parsed.items.length === 0) {
        let text = doc.select("body").text();
        if (text.indexOf("No hits found") !== -1 || text.indexOf("Found 0") !== -1) {
            return Response.success([], "");
        }
        return Response.error("Không tải được danh sách, thử lại sau");
    }
    return Response.success(parsed.items, parsed.next || "");
}
