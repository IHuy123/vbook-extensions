load('config.js');
// input = gallery URL. Comments live on the gallery page itself (#cdiv .c1).
function execute(input, next) {
    let url = normalizeUrl(input ? String(input) : "");
    if (url.charAt(url.length - 1) !== "/") url += "/";
    let response = fetch(url, { timeout: 30000, headers: NW_HEADERS });
    if (!response.ok) return Response.error("HTTP " + response.status + " - thử lại sau");
    let doc = response.html();
    let items = [];
    doc.select("#cdiv .c1").forEach(function (el) {
        let name = el.select(".c3 a").first().text().trim();
        let head = el.select(".c3").text().replace(/\s+/g, " ").trim();
        let date = "";
        let dm = head.match(/Posted on (.+?) by:/);
        if (dm) date = dm[1];
        let score = el.select(".c4").text().replace(/\s+/g, " ").trim();
        let content = el.select(".c6").html()
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, "\"")
            .trim();
        if (!content) return;
        let desc = [date, score].filter(function (s) { return s; }).join(" · ");
        items.push({
            name: name || "Ẩn danh",
            avatar: "",
            content: content,
            description: desc,
            replies: []
        });
    });
    return Response.success(items, "");
}
