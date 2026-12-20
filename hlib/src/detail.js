load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    let pageData = fetchPage(url);
    if (pageData.error) return Response.error(pageData.error);
    let doc = pageData.doc;

    let name = pageTitle(doc);
    if (!name) return Response.error("Không đọc được tên truyện từ hlib.cc.");

    let description = cleanText(doc.select("#desc").first().text())
        .replace(/\s*展开$/, "");
    if (description === "/") description = "";
    if (!description) {
        let items = doc.select("li.list-group-item");
        for (let i = 0; i + 1 < items.size(); i++) {
            if (cleanText(items.get(i).text()) === "简介") {
                description = cleanText(items.get(i + 1).text());
                break;
            }
        }
        if (description === "/") description = "";
    }

    let tags = tagsFrom(doc);
    let date = cleanText(doc.select("div.d-flex span.text-sm.text-gray").first().text());
    let detailParts = [];
    if (date) detailParts.push(date);
    if (tags.length > 0) detailParts.push(tags.join(", "));

    let author = authorFrom(doc);
    let authorId = authorIdFrom(doc);
    let genres = [];
    if (authorId) {
        let following = followState(doc);
        genres.push({
            title: following ? "★ Đang theo dõi tác giả · chạm để bỏ" : "☆ Theo dõi tác giả",
            input: JSON.stringify({
                authorId: authorId,
                authorName: author,
                bookUrl: url,
                bookName: name,
                n: Date.now() + "-" + Math.floor(Math.random() * 1000000)
            }),
            script: "follow_chip.js"
        });
        genres.push({
            title: author ? "Truyện của " + author : "Truyện của tác giả",
            input: "/u/n/" + authorId,
            script: "list.js"
        });
    }
    tags.forEach(function (tag) {
        genres.push({
            title: tag,
            input: "/tag/" + encodeURIComponent(tag),
            script: "list.js"
        });
    });

    return Response.success({
        name: name,
        author: author,
        cover: "",
        description: description,
        detail: detailParts.join("<br>"),
        url: url,
        type: "novel",
        format: "novel",
        ongoing: true,
        nsfw: true,
        genres: genres
    });
}
