load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    if (url.charAt(url.length - 1) !== "/") url += "/";
    let response = fetch(url, { timeout: 30000, headers: NW_HEADERS });
    if (!response.ok) return Response.error("HTTP " + response.status + " - thử lại sau");
    let doc = response.html();
    let name = doc.select("#gn").text().trim();
    if (!name) {
        return Response.error("Link gallery đã hết hạn (token thay đổi), mở lại từ danh sách");
    }
    let cover = "";
    let cm = doc.select("#gd1 div").attr("style").match(/url\(([^)]+)\)/);
    if (cm) cover = cm[1];
    let category = doc.select("#gdc").text().trim();
    let uploader = doc.select("#gdn").text().trim();
    let rating = doc.select("#rating_label").text().trim();
    let votes = doc.select("#rating_count").text().trim();
    let info = [];
    doc.select("#gdd tr").forEach(function (el) { info.push(el.text().trim()); });
    let author = "";
    let tags = [];
    doc.select("#taglist a").forEach(function (el) {
        let id = el.attr("id") || "";
        let m = id.match(/^ta_([a-z]+):(.+)$/);
        if (!m) return;
        let ns = m[1];
        let tag = m[2].replace(/_/g, " ");
        if ((ns === "artist" || ns === "group") && !author) author = tag;
        tags.push({ ns: ns, tag: tag });
    });
    // Similar-story shortcuts first (Vietnamese labels), then uploader,
    // then the remaining tags. All searches keep the Chinese filter.
    let genres = [];
    let headLabels = { parody: "Cùng parody: ", artist: "Cùng tác giả: ", group: "Cùng nhóm: " };
    ["parody", "artist", "group"].forEach(function (ns) {
        tags.forEach(function (t) {
            if (t.ns === ns) genres.push({ title: headLabels[ns] + t.tag, input: tagQuery(ns, t.tag), script: "search.js" });
        });
    });
    if (uploader) {
        genres.push({ title: "Người đăng: " + uploader, input: "uploader:" + uploader, script: "search.js" });
    }
    tags.forEach(function (t) {
        if (t.ns === "parody" || t.ns === "artist" || t.ns === "group" || t.ns === "language") return;
        genres.push({ title: t.ns + ": " + t.tag, input: tagQuery(t.ns, t.tag), script: "search.js" });
    });
    let gj = doc.select("#gj").text().trim();
    let detailLines = [];
    if (category) detailLines.push("Thể loại: " + category);
    if (uploader) detailLines.push("Uploader: " + uploader);
    if (rating) detailLines.push(rating + (votes ? " (" + votes + " votes)" : ""));
    for (let i = 0; i < info.length; i++) detailLines.push(info[i]);
    return Response.success({
        name: name,
        author: author || uploader,
        cover: cover ? absUrl(cover) + "#referrerpolicy=no-referrer" : "",
        description: gj,
        detail: detailLines.join("<br>"),
        url: url,
        type: "comic",
        format: "comic",
        ongoing: false,
        genres: genres,
        comments: [
            { title: "Bình luận (" + doc.select("#cdiv .c1").size() + ")", input: url, script: "comments.js" }
        ]
    });
}
