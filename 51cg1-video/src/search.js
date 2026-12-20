load('config.js');
// Search + list script. Input is a keyword, or a list path from home/genre/
// explore: "/" (home), "/category/<slug>/", "/tag/<keyword>/".
// Pagination appends the page number: /page/2/, /category/<slug>/2/,
// /search/<keyword>/2/ (verified on the live site).
function execute(query, page) {
    query = cleanText(query || "");
    let pageNum = parseInt(page || "1", 10);
    if (!pageNum || pageNum < 1) pageNum = 1;

    let path;
    if (!query || query === "/") {
        path = "/";
    } else if (query.charAt(0) === "/" || /^https?:\/\//i.test(query)) {
        path = normalizeUrl(query).substring(BASE_URL.length) || "/";
        path = path.split("?")[0].split("#")[0];
        if (path.charAt(path.length - 1) !== "/") path += "/";
    } else {
        path = "/search/" + encodeURIComponent(query) + "/";
    }

    let url;
    if (pageNum <= 1) url = BASE_URL + path;
    else if (path === "/") url = BASE_URL + "/page/" + pageNum + "/";
    else url = BASE_URL + path + pageNum + "/";

    let response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status + " - " + url);
    let doc = response.html();
    let items = parseListItems(doc);
    if (items.length === 0) return Response.success([], "");
    let next = hasNextPage(doc, pageNum + 1) ? String(pageNum + 1) : "";
    // A full page with no explicit next link usually still has a next page.
    if (!next && items.length >= 15) next = String(pageNum + 1);
    return Response.success(items, next);
}
