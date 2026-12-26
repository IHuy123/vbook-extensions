load('config.js');
// Top tabs: toplists cannot be filtered server-side, so filter here:
// Chinese language + Doujinshi/Manga/Misc, gathering across toplist
// pages until 25 items (max 4 pages per load).
function execute(tl, page) {
    let p = parseInt(page || "0", 10);
    if (isNaN(p) || p < 0) p = 0;
    let cats = { "Doujinshi": true, "Manga": true, "Misc": true };
    let items = [];
    let fetched = 0;
    let hasMore = false;
    while (items.length < 25 && fetched < 4) {
        let url = BASE_URL + "/toplist.php?tl=" + tl + (p + fetched > 0 ? "&p=" + (p + fetched) : "");
        let response = fetch(url, { timeout: 30000, headers: NW_HEADERS });
        if (!response.ok) {
            if (items.length) break;
            return Response.error("HTTP " + response.status + " - thử lại sau");
        }
        let doc = response.html();
        let parsed = parseList(doc);
        fetched++;
        hasMore = false;
        doc.select("a").forEach(function (a) {
            let h = a.attr("href") || "";
            if (h.indexOf("toplist.php?tl=" + tl + "&p=" + (p + fetched)) !== -1) hasMore = true;
        });
        parsed.items.forEach(function (it) {
            if (!it._chinese || !cats[it.tag]) return;
            if (it._rank) it.description = "#" + it._rank + " · " + it._score + " điểm · " + it.description;
            delete it._rank;
            delete it._score;
            delete it._chinese;
            items.push(it);
        });
        if (!parsed.items.length) break;
    }
    if (!items.length) return Response.success([], "");
    return Response.success(items, hasMore ? String(p + fetched) : "");
}
