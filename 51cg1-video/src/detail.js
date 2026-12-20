load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    if (url.charAt(url.length - 1) !== "/") url += "/";
    let response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    let doc = response.html();
    let name = cleanText(doc.select("article h1, h1").first().text())
        || stripTags(doc.select("meta[property='og:title']").attr("content"));
    let cover = coverFromCard(doc.select("article").first());
    if (!cover) {
        let img = doc.select(".post-content img[z-image-loader-url], .post-content img[x-image-loader-url]").first();
        cover = coverFromImg(img);
    }
    let genres = [];
    let seen = {};
    doc.select("a[href*='/category/']").forEach(function (a) {
        let m = String(a.attr("href") || "").match(/\/category\/([^\/\?#]+)\/?(?:\?|#|$)/);
        let title = cleanText(a.text());
        if (!m || seen[m[1]] || !title || title.length > 40 || genres.length >= 8) return;
        seen[m[1]] = true;
        genres.push({ title: title, input: "/category/" + m[1] + "/", script: "search.js" });
    });
    return Response.success({
        name: name,
        author: cleanText(doc.select("a[href*='/author/']").first().text()),
        cover: cover ? cover + "#script=image.js" : "",
        description: cleanText(doc.select("meta[name='description']").attr("content")),
        url: url,
        type: "video",
        format: "series",
        ongoing: false,
        genres: genres,
        comments: [{ title: "Bình luận", input: articleId(url), script: "comments.js" }]
    });
}
