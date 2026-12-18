load('config.js');
function execute() {
    let response = fetch(BASE_URL + "/");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let doc = response.html();
    let items = parseListItems(doc);
    let top = items.slice(0, 8);
    return Response.success([
        { id: "top", type: "news_hero", title: "Tiêu điểm", items: top },
        { id: "latest", type: "news_list", title: "Mới nhất", script: "search.js", input: "/" }
    ]);
}
