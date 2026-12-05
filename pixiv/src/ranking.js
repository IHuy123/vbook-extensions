load("config.js");
// Bảng xếp hạng tiểu thuyết Pixiv (daily / weekly / monthly / daily_r18 ...).
// R-18 cần cookie đăng nhập đã lưu ở Cài đặt extension.
// input: mode ranking, ví dụ "daily_r18", "weekly_r18", "daily", "weekly", "monthly", "rookie"...
// Mỗi trang 50 truyện, tối đa 2 trang (top 100).
function execute(input, page) {
    var mode = input || "daily_r18";
    page = page ? parseInt(page) : 1;
    if (page < 1) page = 1;
    if (page > 2) return Response.success([], "");

    var body = api("/ajax/ranking/novel?mode=" + encodeURIComponent(mode) +
        "&content=novel&p=" + page + "&lang=zh");
    if (!body) {
        return Response.error("Không tải được bảng xếp hạng (kiểm tra Cookie trong cài đặt extension còn hạn / đã đăng nhập chưa). Mode R-18 bắt buộc đăng nhập.");
    }

    var data = (body.display_a && body.display_a.rank_a) || [];
    var items = rankingToList(data);
    // Pixiv ranking chỉ có p=1 (1–50) và p=2 (51–100)
    var next = (data.length >= 50 && page < 2) ? String(page + 1) : "";
    return Response.success(items, next);
}

// API ranking trả cover 100x100 → nâng lên 600x600 (cùng kích thước với search) rồi mới proxy.
function rankingCover(url) {
    if (!url) return "";
    url = String(url).replace(/\/c\/\d+x\d+\//, "/c/600x600/");
    return imgUrl(url);
}

// Map item ranking (snake_case) → format vBook, ưu tiên series nếu có
function rankingToList(data) {
    var out = [], seen = {};
    (data || []).forEach(function (n) {
        if (!n || !n.id) return;
        var seriesId = n.series_id || n.seriesId;
        var isSeries = !!seriesId;
        var key = isSeries ? "s" + seriesId : "n" + n.id;
        if (seen[key]) return;
        seen[key] = true;

        var title = (isSeries && (n.series_title || n.seriesTitle))
            ? (n.series_title || n.seriesTitle)
            : (n.title || "");
        // Thêm hạng vào mô tả để dễ nhận biết
        var rank = n.rank ? ("#" + n.rank + " · ") : "";
        var user = n.user_name || n.userName || "";
        var chars = n.character_count || n.textCount || n.characterCount || "";
        var desc = rank + user + (chars ? " · " + chars + " 字" : "");

        out.push({
            name: title,
            link: isSeries
                ? BASE_URL + "/novel/series/" + seriesId
                : novelLink(n.id),
            cover: rankingCover(n.url || ""),
            description: desc,
            host: BASE_URL
        });
    });
    return out;
}
