load("config.js");

// Chip hành động ở trang chi tiết: theo dõi tác giả.
// Nonce chống chạy lại cùng một chip (kéo làm mới) làm đảo trạng thái;
// mở lại trang chi tiết sẽ sinh nonce mới. Thành công thì im lặng
// (Response.error("") giữ nguyên trang, không list, không thông báo).
var NONCE_KEY = "pixiv_action_nonce";

function fail(message) {
    return Response.error(message);
}

function execute(input, page) {
    var info = {};
    try {
        info = JSON.parse(String(input || "{}")) || {};
    } catch (error) {
        info = {};
    }
    if (!info.action || !info.id) return fail("Thiếu thông tin hành động.");

    try {
        if (info.n && localStorage.getItem(NONCE_KEY) === String(info.n)) {
            return Response.error("");
        }
        if (info.n) localStorage.setItem(NONCE_KEY, String(info.n));
    } catch (error) {
    }

    var token = csrfToken();
    if (!token) {
        return fail("Chưa đăng nhập Pixiv trong vBook. Hãy mở pixiv.net trong trình duyệt của vBook, đăng nhập rồi thử lại.");
    }

    if (info.action === "follow") {
        var p = api("/ajax/user/" + info.id + "?full=1&lang=zh");
        var followed = p ? boolOrNull(p.isFollowed) : null;
        var body = followed === true
            ? "mode=delete_bookmark_user&user_id=" + info.id
            : "mode=add_bookmark_user&restrict=0&user_id=" + info.id;
        var res = apiPostForm("/touch/ajax_api/ajax_api.php", body, token);
        if (res && res.ok) {
            try { cacheStorage.removeItem("followed_" + info.id); } catch (error) {}
            return Response.error("");
        }
        return fail("Theo dõi/bỏ theo dõi thất bại. Kiểm tra đăng nhập Pixiv trong vBook rồi thử lại.");
    }

    return fail("Hành động không hỗ trợ.");
}
