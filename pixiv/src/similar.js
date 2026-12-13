load("config.js");
// Truyện liên quan. input = ID truyện.
// Trang 1: /recommend/init (18 truyện + nextIds).
// Trang 2+: lấy tiếp từ nextIds đã cache, batch qua /ajax/user/1/novels.
var PER = 18;

function execute(input, page) {
    var m = String(input || "").match(/\d+/);
    if (!m) return Response.error("Thiếu ID truyện");
    var novelId = m[0];
    page = page ? parseInt(page) : 1;
    if (page < 1) page = 1;

    var cacheKey = "similar_" + novelId;
    var nextIds = null;
    try { nextIds = JSON.parse(cacheStorage.getItem(cacheKey) || "null"); } catch (e) { nextIds = null; }

    if (page === 1 || !nextIds) {
        var body = api("/ajax/novel/" + novelId + "/recommend/init?limit=" + PER + "&lang=zh");
        if (!body) return Response.error("Không tải được truyện liên quan");
        var list = body.novels || (body.thumbnails && body.thumbnails.novel) || [];
        nextIds = body.nextIds || [];
        try { cacheStorage.setItem(cacheKey, JSON.stringify(nextIds)); } catch (e2) {}
        var items = toList(list);
        console.log("truyện liên quan " + novelId + " trang 1: " + items.length + " mục, còn " + nextIds.length + " id");
        return Response.success(items, nextIds.length > 0 ? "2" : "");
    }

    var start = (page - 2) * PER;
    var batch = nextIds.slice(start, start + PER);
    if (!batch.length) return Response.success([], "");

    var qs = batch.map(function (i) { return "ids%5B%5D=" + i; }).join("&");
    var map = api("/ajax/user/1/novels?" + qs + "&lang=zh");
    if (!map) return Response.error("Không tải thêm truyện liên quan");
    var ordered = [];
    batch.forEach(function (i) { if (map[i]) ordered.push(map[i]); });
    var items = toList(ordered);
    var hasMore = start + PER < nextIds.length;
    console.log("truyện liên quan " + novelId + " trang " + page + ": " + items.length + " mục");
    return Response.success(items, hasMore ? String(page + 1) : "");
}
