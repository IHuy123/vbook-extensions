var BASE_URL = "https://www.pixiv.net";
// Để trống: app tự gửi cookie đã lưu ở Cài đặt extension > Cookie. Chỉ điền nếu muốn ép cookie riêng.
var COOKIE = "";
// Proxy ảnh (theo tiện ích tham khảo). Đặt "" nếu muốn dùng thẳng i.pximg.net
var IMG_PROXY = "https://i0.wp.com/pximg.perennialte.ch";

function headers() {
    var h = {
        "Referer": BASE_URL + "/",
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"
    };
    if (COOKIE) h["Cookie"] = COOKIE;
    return h;
}

function api(path) {
    var r;
    try {
        r = fetch(BASE_URL + path, { headers: headers(), timeout: 20000 });
    } catch (e) {
        console.log("API lỗi mạng " + path + ": " + e);
        return null;
    }
    if (!r || !r.ok) {
        console.log("HTTP " + (r ? r.status : "?") + " " + path);
        return null;
    }
    var j;
    try {
        j = r.json();
    } catch (e2) {
        console.log("API không phải JSON " + path);
        return null;
    }
    if (!j || j.error) {
        console.log("API lỗi " + path + ": " + (j ? j.message : "rỗng"));
        return null;
    }
    return j.body;
}

function novelLink(id) {
    return BASE_URL + "/novel/show.php?id=" + id;
}

// Chuyển danh sách novel của Pixiv sang định dạng vBook (gộp truyện cùng series)
function toList(data) {
    var out = [], seen = {};
    (data || []).forEach(function (n) {
        if (!n || !n.id) return;
        var isSeries = !!n.seriesId;
        var key = isSeries ? "s" + n.seriesId : "n" + n.id;
        if (seen[key]) return;
        seen[key] = true;
        out.push({
            name: isSeries && n.seriesTitle ? n.seriesTitle : n.title,
            link: isSeries ? BASE_URL + "/novel/series/" + n.seriesId : novelLink(n.id),
            cover: n.url || "",
            description: (n.userName || "") + (n.textCount ? " · " + n.textCount + " 字" : ""),
            host: BASE_URL
        });
    });
    return out;
}

function searchTag(tag, page, mode, sMode) {
    page = page ? parseInt(page) : 1;
    var t = encodeURIComponent(tag);
    var body = api("/ajax/search/novels/" + t + "?word=" + t + "&order=date_d&mode=" + mode +
        "&p=" + page + "&s_mode=" + sMode + "&lang=zh");
    if (!body || !body.novel) return Response.error("Không tải được danh sách");
    var data = body.novel.data || [];
    return Response.success(toList(data), data.length > 0 ? String(page + 1) : "");
}

function imgUrl(u) {
    if (!u) return "";
    u = String(u);
    return IMG_PROXY ? u.replace("https://i.pximg.net", IMG_PROXY) : u;
}

// Số chương ĐẦU được quét ảnh khi mở trang chi tiết của một series (mỗi chương = 1 request).
// Chỉnh trong Cài đặt extension (scan_chapters); 0 = tắt. Giá trị mặc định nếu app không truyền cài đặt: 2.
var IMG_SCAN_MAX = 2;
try {
    var scanSetting = parseInt(scan_chapters);
    if (!isNaN(scanSetting) && scanSetting >= 0) IMG_SCAN_MAX = scanSetting;
} catch (error) {
}

// Chất lượng ảnh trong chương: "Nhỏ" | "Vừa" | "Gốc" (cài đặt image_quality).
var IMG_QUALITY = "Nhỏ";
try {
    if (image_quality) IMG_QUALITY = String(image_quality);
} catch (error) {
}

// Thứ tự ưu tiên các bản ảnh theo chất lượng. kind: "upload" (ảnh tải lên trong truyện)
// hoặc "pixiv" (ảnh minh họa Pixiv: small / medium / regular / original)
function imageKeyOrder(kind) {
    var q = IMG_QUALITY;
    if (kind === "upload") {
        if (q === "Gốc") return ["original", "1200x1200", "480mw"];
        if (q === "Vừa") return ["1200x1200", "480mw", "original"];
        return ["480mw", "1200x1200", "original"];
    }
    if (q === "Gốc") return ["original", "regular", "medium", "small"];
    if (q === "Vừa") return ["regular", "medium", "small", "original"];
    return ["small", "medium", "regular", "original"];
}

// Chọn bản ảnh đầu tiên có trong urls theo thứ tự ưu tiên. Trả { url, key, fallback } hoặc null.
function pickImage(urls, kind) {
    if (!urls) return null;
    var order = imageKeyOrder(kind);
    for (var i = 0; i < order.length; i++) {
        if (urls[order[i]]) return { url: urls[order[i]], key: order[i], fallback: i > 0 };
    }
    return null;
}

// Đếm ảnh trong nội dung truyện: [uploadedimage:ID] và [pixivimage:ID] / [pixivimage:ID-trang]
function countImages(text) {
    text = String(text || "");
    var a = text.match(/\[uploadedimage:\d+\]/g) || [];
    var b = text.match(/\[pixivimage:\d+(?:-\d+)?\]/g) || [];
    return a.length + b.length;
}

// Cache ngắn hạn dùng chung detail/toc (cùng mẫu cacheStorage 10 phút như userFollowed):
// mở chi tiết series rồi mở mục lục không gọi lại content_titles, quét ảnh không tải lại chương.
var SERIES_CACHE_TTL = 600000;

function seriesCacheGet(key) {
    try {
        var cached = JSON.parse(cacheStorage.getItem(key) || "null");
        if (cached && (new Date().getTime() - cached.t) < SERIES_CACHE_TTL) return cached.v;
    } catch (e) {
    }
    return null;
}

function seriesCacheSet(key, value) {
    try { cacheStorage.setItem(key, JSON.stringify({ v: value, t: new Date().getTime() })); } catch (e) {}
}

// Danh sách tên chương của series; [] nếu không tải được (kết quả rỗng/lỗi không cache)
function seriesContentTitles(seriesId) {
    var key = "ct_" + seriesId;
    var cached = seriesCacheGet(key);
    if (cached && cached.length) return cached;
    var t = api("/ajax/novel/series/" + seriesId + "/content_titles");
    var arr = t && t.length ? t : [];
    if (arr.length) seriesCacheSet(key, arr);
    return arr;
}

// Số ảnh trong một chương; null nếu không tải được chương (không cache lỗi)
function novelImageCount(novelId) {
    var key = "imgc_" + novelId;
    var cached = seriesCacheGet(key);
    if (cached !== null && cached !== undefined) return cached;
    var n = api("/ajax/novel/" + novelId + "?lang=zh");
    if (!n) return null;
    var count = countImages(n.content);
    seriesCacheSet(key, count);
    return count;
}

// ===== Xem theo tác giả =====
// Số truyện tối đa đưa vào mục lục khi mở trang tác giả bằng link users/ID (mỗi 50 truyện = 1 request).
var TOC_USER_MAX = 200;

// Lấy ID tác giả từ link ".../users/ID" hoặc từ chuỗi chỉ gồm số
function userIdFrom(s) {
    s = String(s || "");
    var m = s.match(/users\/(\d+)/) || s.match(/^\s*(\d+)\s*$/);
    return m ? m[1] : "";
}

// Danh sách ID truyện của tác giả, mới nhất trước. null nếu không tải được.
function userNovelIds(uid) {
    var body = api("/ajax/user/" + uid + "/profile/all?lang=zh");
    if (!body) return null;
    var ids = [], novels = body.novels;
    if (novels && !Array.isArray(novels)) {
        for (var k in novels) ids.push(String(k));
    } else if (Array.isArray(novels)) {
        novels.forEach(function (x) { if (x && x.id) ids.push(String(x.id)); });
    }
    ids.sort(function (a, b) { return parseInt(b) - parseInt(a); });
    return ids;
}

// Thông tin chi tiết của một nhóm ID truyện (giữ đúng thứ tự ids)
function userNovels(uid, ids) {
    if (!ids.length) return [];
    var q = ids.map(function (i) { return "ids%5B%5D=" + i; }).join("&");
    var body = api("/ajax/user/" + uid + "/novels?" + q + "&lang=zh");
    if (!body) return [];
    var out = [];
    if (Array.isArray(body)) return body;
    ids.forEach(function (i) { if (body[i]) out.push(body[i]); });
    return out;
}

// Một trang (24 truyện) trong danh sách truyện của tác giả
function authorPage(uid, page) {
    var per = 24;
    page = page ? parseInt(page) : 1;
    var ids = null;
    if (page > 1) {
        try { ids = JSON.parse(cacheStorage.getItem("author_" + uid) || "null"); } catch (e) { ids = null; }
    }
    if (!ids) {
        ids = userNovelIds(uid);
        if (!ids) return Response.error("Không tải được danh sách truyện của tác giả " + uid + " (kiểm tra Cookie trong cài đặt extension)");
        try { cacheStorage.setItem("author_" + uid, JSON.stringify(ids)); } catch (e2) {}
    }
    var items = toList(userNovels(uid, ids.slice((page - 1) * per, page * per)));
    console.log("tác giả " + uid + " trang " + page + ": " + items.length + " mục / " + ids.length + " truyện");
    return Response.success(items, page * per < ids.length ? String(page + 1) : "");
}

// Chip "Tác giả: tên" ở trang chi tiết, bấm vào để xem truyện của tác giả
// Chuyển giá trị isFollowed của Pixiv thành true / false / null (null = không biết, ví dụ chưa đăng nhập)
function boolOrNull(f) {
    if (f === true || String(f) === "true") return true;
    if (f === false || String(f) === "false") return false;
    return null;
}

// Tác giả có đang được tài khoản đăng nhập theo dõi không: true / false / null.
// Kết quả "biết chắc" được nhớ 10 phút trong cacheStorage nên mở lại trang chi tiết không tốn thêm request.
function userFollowed(userId) {
    if (!userId) return null;
    var key = "followed_" + userId;
    try {
        var cached = JSON.parse(cacheStorage.getItem(key) || "null");
        if (cached && (new Date().getTime() - cached.t) < 600000) return cached.v;
    } catch (error) {
    }
    var p = api("/ajax/user/" + userId + "?full=1&lang=zh");
    var v = p ? boolOrNull(p.isFollowed) : null;
    if (v !== null) {
        try { cacheStorage.setItem(key, JSON.stringify({ v: v, t: new Date().getTime() })); } catch (error2) {}
    }
    return v;
}

// Chip app không đổi màu được, nên tác giả đang theo dõi được đánh dấu bằng ★ và chữ ngay trên chip.
function authorChip(userId, name, followed) {
    if (!userId) return [];
    var on = followed === true;
    return [{
        title: (on ? "★ " : "") + "Tác giả: " + (name || userId) + (on ? " · Đã theo dõi" : ""),
        input: String(userId),
        script: "author.js"
    }];
}

// ========== Hành động tài khoản: theo dõi tác giả ==========
// Cần đăng nhập Pixiv trong vBook (cookie của tiện ích). POST cần x-csrf-token
// lấy từ dữ liệu trang chủ. Chip bấm vào chạy action_chip.js, im lặng khi thành công.
function csrfToken() {
    try {
        var page = fetch(BASE_URL + "/", { headers: headers(), timeout: 20000 });
        var html = page && page.ok ? page.text() : "";
        var m = html.match(/token\\":\\"([a-f0-9]{16,})/) || html.match(/"token"\s*:\s*"([a-f0-9]{16,})"/);
        return m ? m[1] : "";
    } catch (error) {
        return "";
    }
}

function apiPost(path, body, token) {
    var h = headers();
    h["Content-Type"] = "application/json";
    h["x-csrf-token"] = token;
    try {
        var r = fetch(BASE_URL + path, { method: "POST", headers: h, body: JSON.stringify(body), timeout: 20000 });
        if (!r) return null;
        var j = null;
        try { j = r.json(); } catch (e) {}
        return { status: r.status, ok: r.ok && j && !j.error, body: j ? j.body : null };
    } catch (error) {
        return null;
    }
}

function apiPostForm(path, body, token) {
    var h = headers();
    h["Content-Type"] = "application/x-www-form-urlencoded";
    h["x-csrf-token"] = token;
    try {
        var r = fetch(BASE_URL + path, { method: "POST", headers: h, body: body, timeout: 20000 });
        if (!r) return null;
        var t = "";
        try { t = r.text(); } catch (e) {}
        return { status: r.status, ok: r.ok && t.indexOf('"isSucceed":true') >= 0, text: t };
    } catch (error) {
        return null;
    }
}

function actionChip(title, action, id, state) {
    return {
        title: title,
        input: JSON.stringify({ action: action, id: String(id), state: state, n: String(new Date().getTime()) + Math.random() }),
        script: "action_chip.js"
    };
}

function followChip(userId, followed) {
    if (!userId) return [];
    var on = followed === true;
    return [actionChip(on ? "★ Đang theo dõi tác giả · chạm để bỏ" : "☆ Theo dõi tác giả", "follow", userId, on)];
}

// Dòng "Tác giả: tên" trong phần thông tin của trang chi tiết
function authorLine(name, followed) {
    return "Tác giả: " + name + (followed === true ? " ★ Đã theo dõi" : "");
}

// ========== Tag tự động / tần suất / danh sách đen ==========
// custom_tags (localDatabase): danh sách tag đang dùng (cài đặt "Tag của bạn")
// tag_blacklist (localDatabase): tag bị chặn tự động
// localStorage tag_freq: { "normKey": { name, count } }
// localStorage tag_seen_ids: { "n123": 1, "s456": 1 } — mỗi truyện/series chỉ đếm 1 lần
// localStorage tag_snapshot: JSON mảng tên tag đã biết (cập nhật mỗi lần thêm/đồng bộ) — phát hiện user xóa trong cài đặt

var TAG_TABLE = "custom_tags";
var TAG_BL_TABLE = "tag_blacklist";
var TAG_FREQ_KEY = "tag_freq";
var TAG_SEEN_KEY = "tag_seen_ids";
var TAG_SNAP_KEY = "tag_snapshot";

// Cache trong một lần chạy script: blacklist/freq/snapshot chỉ đọc một lần,
// thay đổi gom lại và ghi một lần ở flushTagStores() (cuối collectNovelTags / genre).
// Định dạng dữ liệu lưu trữ giữ nguyên như cũ.
var _blSet = null;       // { normKey: 1 } — null = chưa nạp (hoặc nạp lỗi, thử lại lần sau)
var _freqMap = null;     // object tag_freq đã parse
var _freqDirty = false;
var _snapCache = null;   // mảng snapshot đã parse
var _snapDirty = false;

function normKey(t) {
    return String(t || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "").toLowerCase();
}

function tagReadJson(key, fallback) {
    try {
        var v = localStorage.getItem(key);
        if (v === null || v === undefined || v === "") return fallback;
        return JSON.parse(String(v));
    } catch (e) {
        return fallback;
    }
}
function tagWriteJson(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) {}
}

function tagDbList(table) {
    try {
        var rows = localDatabase.list("", table);
        if (rows === null || rows === undefined) return null;
        var out = [];
        for (var i = 0; i < rows.length; i++) {
            if (rows[i] && rows[i].key) out.push(String(rows[i].key));
        }
        return out;
    } catch (e) {
        return null;
    }
}

function tagDbUpsert(table, key, value) {
    try { return !!localDatabase.upsert("", table, key, value || "1"); } catch (e) { return false; }
}

function isBlacklisted(name) {
    if (!_blSet) {
        var rows = tagDbList(TAG_BL_TABLE);
        if (!rows) return false;   // đọc lỗi: không cache, lần gọi sau thử lại như cũ
        _blSet = {};
        rows.forEach(function (t) { _blSet[normKey(t)] = 1; });
    }
    return !!_blSet[normKey(name)];
}

// ----- Snapshot: danh sách tên tag đã biết (để nhận ra tag vừa bị xóa) -----
function snapRead() {
    if (!_snapCache) {
        var a = tagReadJson(TAG_SNAP_KEY, []);
        _snapCache = Array.isArray(a) ? a : [];
    }
    return _snapCache;
}
function snapWrite(arr) {
    _snapCache = arr;
    _snapDirty = true;
}
function snapHas(arr, name) {
    var k = normKey(name);
    for (var i = 0; i < arr.length; i++) {
        if (normKey(arr[i]) === k) return true;
    }
    return false;
}
function snapAdd(name) {
    var a = snapRead();
    if (!snapHas(a, name)) { a.push(name); snapWrite(a); }
}
function snapRemove(name) {
    var k = normKey(name);
    snapWrite(snapRead().filter(function (t) { return normKey(t) !== k; }));
}

// Đồng bộ việc XÓA: tag có trong snapshot nhưng nay không còn trong "Tag của bạn" → danh sách đen.
// Gọi ở đầu mọi thao tác liên quan tới tag (mở Thể loại, mở trang chi tiết, nhập hàng loạt)
// để không bỏ sót việc xóa, kể cả khi user không mở Thể loại ngay sau khi xóa.
function reconcileTags() {
    var current = tagDbList(TAG_TABLE);
    if (current === null) return;          // không đọc được DB: KHÔNG coi là đã xóa hết
    var curKeys = {};
    current.forEach(function (t) { curKeys[normKey(t)] = 1; });

    var prev = snapRead(), kept = [];
    prev.forEach(function (t) {
        var k = normKey(t);
        if (!k) return;
        if (curKeys[k]) { kept.push(t); return; }
        blockTag(t, "deleted");
    });
    current.forEach(function (t) { if (!snapHas(kept, t)) kept.push(t); });
    snapWrite(kept);
}

// ----- Tự động chặn -----
// Một tag bị chặn tự động nếu:
//   1. chứa chữ Nhật (hiragana / katakana), ví dụ "オリジナル";
//   2. chỉ có ký tự đặc biệt (ví dụ ",", "♡");
//   3. gồm từ 2 đoạn trở lên ngăn bởi ký tự đặc biệt, ví dụ "中文/中国语/Chinese", "BL・GL", "Re:Zero".
// Không tính là ký tự đặc biệt: chữ, số, dấu cách, dấu gạch ngang "-" và nháy "'" (để giữ "R-18", "Sci-Fi", "Let's").
// Giới hạn: tag Nhật chỉ toàn Hán tự (ví dụ "恋愛") không có kana nên không nhận ra được.
var DEFAULT_BLOCKED = ["中文"];
var KANA_RE = /[\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FC-\u30FF\uFF66-\uFF9D]/;

// true nếu ký tự là ký tự đặc biệt (dùng để tách đoạn)
function isSpecialChar(code) {
    if (code >= 0x21 && code <= 0x2F) return code !== 0x2D && code !== 0x27; // ASCII punct, trừ - và '
    if (code >= 0x3A && code <= 0x40) return true;
    if (code >= 0x5B && code <= 0x60) return true;
    if (code >= 0x7B && code <= 0x7E) return true;
    if (code >= 0xA1 && code <= 0xBF) return true;            // Latin-1 punct (gồm ·)
    if (code >= 0x3000 && code <= 0x303F) return code !== 0x3005 && code !== 0x3006 && code !== 0x3007; // CJK punct
    if (code === 0x30FB) return true;                          // ・ katakana middle dot
    if (code >= 0xFF01 && code <= 0xFF0F) return true;         // fullwidth punct
    if (code >= 0xFF1A && code <= 0xFF20) return true;
    if (code >= 0xFF3B && code <= 0xFF40) return true;
    if (code >= 0xFF5B && code <= 0xFF65) return true;
    if (code >= 0x2000 && code <= 0x2BFF) return true;         // general punct, ký hiệu, mũi tên, ★ ♡ ...
    if (code >= 0xD800 && code <= 0xDFFF) return true;         // surrogate (emoji ngoài BMP)
    return false;
}

// Lý do chặn ("" nếu không bị chặn)
function tagBlockReason(name) {
    var t = normKey(name);
    if (!t) return "trống";
    if (KANA_RE.test(t)) return "tiếng Nhật";
    var runs = 0, inRun = false;
    for (var i = 0; i < t.length; i++) {
        var code = t.charCodeAt(i);
        if (isSpecialChar(code)) {
            inRun = false;
        } else if (!inRun) {
            inRun = true;
            runs++;
        }
    }
    if (runs === 0) return "chỉ ký tự đặc biệt";
    if (runs >= 2) return "nhiều đoạn";
    return "";
}

// Chuyển tag vào danh sách đen: bỏ khỏi "Tag của bạn", gỡ tần suất và snapshot
function blockTag(name, reason) {
    if (!name) return;
    tagDbUpsert(TAG_BL_TABLE, name, reason || "1");
    if (_blSet) _blSet[normKey(name)] = 1;
    try { localDatabase.delete("", TAG_TABLE, name); } catch (e) {}
    removeTagFreq(name);
    snapRemove(name);
}

// Trả true nếu tag bị chặn tự động (đã được đưa vào danh sách đen)
function autoBlockJunk(name) {
    if (tagBlockReason(name) === "") return false;
    blockTag(name, "auto");
    return true;
}

// Thêm DEFAULT_BLOCKED vào danh sách đen đúng một lần (cờ bl_seed_v1)
function seedDefaultBlacklist() {
    try { if (localStorage.getItem("bl_seed_v1")) return; } catch (e) { return; }
    DEFAULT_BLOCKED.forEach(function (t) { if (!isBlacklisted(t)) blockTag(t, "default"); });
    try { localStorage.setItem("bl_seed_v1", "1"); } catch (e) {}
}

// Lấy tên tag thô từ object tags của Pixiv (novel/series)
function extractTagNames(tags) {
    var arr = [];
    if (!tags) return arr;
    if (tags.tags) tags = tags.tags;
    (tags || []).forEach(function (t) {
        var name = typeof t === "string" ? t : (t && t.tag ? t.tag : "");
        name = String(name || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        if (name && name.length <= 60) arr.push(name);
    });
    return arr;
}

function getFreqMap() {
    if (!_freqMap) {
        var m = tagReadJson(TAG_FREQ_KEY, {});
        _freqMap = m && typeof m === "object" ? m : {};
    }
    return _freqMap;
}

function setFreqMap(m) {
    _freqMap = m || {};
    _freqDirty = true;
}

// Ghi một lần các thay đổi tag_freq / tag_snapshot đã gom trong lần chạy này
function flushTagStores() {
    if (_freqDirty) {
        tagWriteJson(TAG_FREQ_KEY, _freqMap || {});
        _freqDirty = false;
    }
    if (_snapDirty) {
        tagWriteJson(TAG_SNAP_KEY, _snapCache || []);
        _snapDirty = false;
    }
}

function getTagCount(name) {
    var m = getFreqMap();
    var e = m[normKey(name)];
    return e && e.count ? parseInt(e.count, 10) || 0 : 0;
}

// Cộng count; đồng thời đảm bảo tag có trong custom_tags (hiện ở Thể loại + cài đặt)
function incTagCount(name, by) {
    if (!name) return;
    by = by || 1;
    var k = normKey(name);
    if (!k) return;
    var m = getFreqMap();
    var e = m[k];
    if (e) {
        e.count = (parseInt(e.count, 10) || 0) + by;
        if (name && name !== e.name) e.name = name;
    } else {
        m[k] = { name: name, count: by };
    }
    setFreqMap(m);
    tagDbUpsert(TAG_TABLE, name, "1");
    snapAdd(name);
}

function removeTagFreq(name) {
    var m = getFreqMap();
    var k = normKey(name);
    if (m[k]) {
        delete m[k];
        setFreqMap(m);
    }
}

// Thu thập tag từ 1 truyện/series khi mở trang chi tiết.
// workKey: "n{id}" hoặc "s{id}" — mỗi tác phẩm chỉ đếm 1 lần (tránh mở lại bị cộng dồn).
function collectNovelTags(tags, workKey) {
    seedDefaultBlacklist();
    reconcileTags();
    if (!workKey) { flushTagStores(); return; }
    var seen = tagReadJson(TAG_SEEN_KEY, {});
    if (seen[workKey]) { flushTagStores(); return; }
    seen[workKey] = 1;
    tagWriteJson(TAG_SEEN_KEY, seen);

    var names = extractTagNames(tags);
    var added = 0;
    names.forEach(function (name) {
        if (isBlacklisted(name)) return;
        if (autoBlockJunk(name)) return;
        incTagCount(name, 1);
        added++;
    });
    flushTagStores();
    if (added > 0) console.log("tag auto: " + workKey + " +" + added + " tag");
}
