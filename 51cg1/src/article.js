load('crypto.js');
load('config.js');
// Article reader. WordPress REST is disabled on the site, so this
// scrapes the article HTML and rebuilds only the body, in original order:
// first paragraph -> images -> h2 -> paragraph -> images -> h2 -> paragraph
// -> VIDEO (at the site player's position, before Q&A) -> Q&A, stopping at
// the keywords line. No cover is returned: the site og:image is the same
// default picture on every article (v1 showed it at the top of every post);
// the list item's own cover is used instead.
function execute(url) {
    url = normalizeUrl(url);
    if (url.charAt(url.length - 1) !== "/") url += "/";

    let response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status + " - " + url);
    let rawHtml = response.text();
    let mediaUrls = extractMediaUrls(rawHtml);
    let doc = Html.parse(rawHtml);

    let name = cleanText(doc.select("article h1, h1").first().text())
        || stripTags(doc.select("meta[property='og:title']").attr("content"));
    let author = cleanText(doc.select("a[href*='/author/']").first().text());
    let time = cleanText(doc.select("meta[property='article:published_time']").attr("content"))
        || cleanText(doc.select("time").first().attr("datetime"))
        || cleanText(doc.select("time").first().text())
        || findDate(doc.select("article").first().text());
    let tags = [];
    doc.select("a[href*='/tag/']").forEach(function (a) {
        let t = cleanText(a.text());
        if (t && t.length <= 40 && tags.indexOf(t) === -1 && tags.length < 10) tags.push(t);
    });

    doc.select("script, style, nav, footer, aside, header, form, .sidebar, .share, #comments, .comments, .txt-apps, .post-actions, .post-near, .hot-news-section, .content-tabs, .tags, .content-copyright, .modify-time, .table-responsive, .dplayer").remove();
    let articleHtml = doc.select(".post-content").first().html();
    if (!articleHtml || articleHtml.length < 300) articleHtml = doc.select("article").first().html();
    if (!articleHtml || articleHtml.length < 300) articleHtml = doc.select("main").first().html();
    if (!articleHtml || articleHtml.length < 300) articleHtml = rawHtml;

    let extracted = extractArticleContent(articleHtml, mediaUrls);
    let content = embedImages(extracted.content, extracted.images || [], url);
    // Video poster = first decrypted body image (site provides no thumbnail
    // and the reader player does not preload a frame).
    if (EMBEDDED_POSTER) content = content.split("__51CG1_POSTER__").join(EMBEDDED_POSTER);
    else content = content.split(' poster="__51CG1_POSTER__"').join("");
    if (extracted.blockCount < 2 || !stripTags(content)) {
        // Unknown layout: fall back to the cleaned article HTML.
        content = fixContentHtml(articleHtml).replace(/<video[\s\S]*?<\/video>/gi, "");
        if (mediaUrls.length > 0) content += videoHtml(mediaUrls, "");
    }
    if (mediaUrls.length === 0) {
        content += "<p><a href=\"" + escapeHtml(url) + "\">▶ Xem video trên trang gốc</a></p>";
    }
    if (!stripTags(content) && mediaUrls.length === 0) {
        content = "<p><a href=\"" + escapeHtml(url) + "\">Mở bài viết trên trang gốc</a></p>";
    }


    return Response.success({
        name: name,
        cover: "",
        author: author,
        time: time,
        source_name: "51吃瓜网",
        tags: tags,
        content: content,
        content_format: "html",
        comments: [{ title: "Bình luận", input: articleId(url), script: "comments.js" }]
        // No request headers: the image CDN accepts no-Referer requests and
        // rejects the article Referer; images carry referrerpolicy instead.
    });
}
