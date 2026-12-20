load('config.js');
// Comments from the site's own JSON API: /comments/v2/<articleId>.json
// returns the full list (top-level comments with flattened children).
// Page through it 50 at a time; next token is the page number.
function mapComment(c) {
    let avatar = absoluteUrl(c.avatar || "");
    if (avatar && avatar.indexOf("pic.ksfwni.cn") !== -1) avatar += "#script=image.js";
    let desc = cleanText(c.date || "");
    if (c.like_num) desc += (desc ? " · " : "") + "♥ " + c.like_num;
    return {
        name: cleanText(c.author || "") || "Ẩn danh",
        avatar: avatar,
        content: String(c.text || ""),
        description: desc,
        replies: (c.children || []).map(mapComment),
        reply_count: c.reply_num || (c.children ? c.children.length : 0)
    };
}
function execute(input, next) {
    let id = String(input || "").replace(/\D/g, "");
    if (!id) return Response.error("Thiếu id bài viết");
    let response = fetch(BASE_URL + "/comments/v2/" + id + ".json");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let data = response.json();
    if (!Array.isArray(data)) return Response.success([], "");
    let page = parseInt(next || "1", 10) || 1;
    let perPage = 50;
    let start = (page - 1) * perPage;
    let slice = data.slice(start, start + perPage);
    return Response.success(slice.map(mapComment),
        start + perPage < data.length ? String(page + 1) : "");
}
