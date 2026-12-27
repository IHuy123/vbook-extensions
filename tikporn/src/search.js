load('config.js');

function execute(query, page) {
    query = String(query || "").trim();
    if (!query) return Response.success([], "");
    return listResponse("search", query, page);
}
