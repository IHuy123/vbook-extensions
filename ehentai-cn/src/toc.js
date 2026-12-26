load('config.js');
// One chapter = one thumbnail page of the gallery (20 pages of manga),
// so chap.js never has to resolve hundreds of image links at once.
function execute(url) {
    url = normalizeUrl(url);
    if (url.charAt(url.length - 1) !== "/") url += "/";
    let response = fetch(url, { timeout: 30000, headers: NW_HEADERS });
    if (!response.ok) return Response.error("HTTP " + response.status + " - thử lại sau");
    let doc = response.html();
    if (!doc.select("#gn").text().trim()) {
        return Response.error("Link gallery đã hết hạn (token thay đổi), mở lại từ danh sách");
    }
    let length = galleryLength(doc);
    let chunks = length > 0 ? Math.ceil(length / 20) : 1;
    let chapters = [];
    for (let i = 0; i < chunks; i++) {
        let from = i * 20 + 1;
        let to = length > 0 ? Math.min(length, (i + 1) * 20) : (i + 1) * 20;
        chapters.push({
            name: "Trang " + from + "–" + to,
            url: url + "?p=" + i,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(chapters);
}
