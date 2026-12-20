load('config.js');
function execute() {
    let response = fetch(BASE_URL + "/");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let items = parseListItems(response.html());
    return Response.success([
        { id: "top", type: "banner", shape: "movie", items: items.slice(0, 5) },
        { id: "latest", type: "grid", shape: "movie", title: "Mới nhất", script: "search.js", input: "/" }
    ]);
}
