load('crypto.js');
load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    if (url.charAt(url.length - 1) !== "/") url += "/";
    let response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    let urls = extractMediaUrls(response.text());
    if (urls.length === 0) return Response.error("Không tìm thấy video trong bài");
    return Response.success([{ title: "51cg1", data: urls[0] }]);
}
