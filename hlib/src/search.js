load('config.js');
// Guest-safe search: the site search API needs login, so search by tag page.
// An exact tag (e.g. 纯爱) works best; a title keyword may return nothing.
function execute(query, page) {
    query = cleanText(query);
    if (!query) return listResponse("/n", page || "1");
    if (query.charAt(0) === "/" || query.indexOf("http") === 0) {
        return listResponse(query, page || "1");
    }
    return listResponse("/tag/" + encodeURIComponent(query), page || "1");
}
