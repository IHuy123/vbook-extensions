// Thể loại = tag Pixiv (R-18). Mỗi tag mở bằng homer18.js.
//
// Nguồn tag (một danh sách chung, xếp theo số lần xuất hiện):
//   1. Tự động: mở trang chi tiết truyện/series → collectNovelTags (config.js)
//   2. Thủ công: "Tag của bạn" + "Thêm hàng loạt tag" trong Cài đặt
// Xóa tag trong "Tag của bạn" → vào "Danh sách đen tag" (chặn tự động).
//   Việc xóa được ghi nhận mỗi lần mở Thể loại hoặc trang chi tiết, không cần mở Thể loại ngay.
// Tự động chặn: tag có chữ Nhật (kana), chỉ có ký tự đặc biệt (ví dụ ","), hoặc gồm nhiều đoạn ngăn bởi ký tự đặc biệt (ví dụ "中文/中国语/Chinese").
//   Tag tự chặn vẫn hiện trong "Danh sách đen tag"; có thể xóa khỏi đó, nhưng tag dạng này sẽ bị chặn lại khi gặp.
load("config.js");

function parseTags(text) {
    var out = [];
    String(text || "").split(/[\n\r,，、;；|\t]+/).forEach(function (s) {
        var t = s.replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        if (t && t.length <= 60) out.push(t);
    });
    return out;
}

function readStore(key) {
    try {
        var v = localStorage.getItem(key);
        return v === null || v === undefined ? "" : String(v);
    } catch (error) {
        return "";
    }
}
function writeStore(key, value) {
    try { localStorage.setItem(key, value); } catch (error) {}
}

// Tag tự thêm/nhập có tên đã bị chặn → bỏ qua; tag dạng dấu câu/nhiều từ → chặn luôn.
// Nhập hàng loạt khi ô bulk_tags đổi.
// - Tag mới: thêm + count 1
// - Tag đã có: cộng thêm 1 lần xuất hiện
// - Tag trong blacklist (hoặc tự chặn): bỏ qua
function importBulk(existingKeys) {
    var text = "";
    try { text = String(bulk_tags); } catch (error) { text = ""; }
    if (text === "undefined" || !text.replace(/\s+/g, "")) return readReport();
    if (text === readStore("bulk_last")) return readReport();

    var added = [], bumped = [], dups = [], blocked = [], seen = {};
    parseTags(text).forEach(function (t) {
        var k = normKey(t);
        if (!k) return;
        if (seen[k]) { dups.push(t); return; }
        seen[k] = 1;

        if (isBlacklisted(t) || autoBlockJunk(t)) { blocked.push(t); return; }

        if (existingKeys[k]) {
            incTagCount(t, 1);
            bumped.push(t);
            return;
        }

        var ok = false;
        try { ok = localDatabase.upsert("", TAG_TABLE, t, "1"); } catch (error) { ok = false; }
        if (ok) {
            added.push(t);
            existingKeys[k] = 1;
            incTagCount(t, 1);
        } else {
            dups.push(t + " (không lưu được)");
        }
    });

    var report = { added: added.length, bumped: bumped.length, dups: dups, blocked: blocked };
    writeStore("bulk_last", text);
    writeStore("bulk_report", JSON.stringify(report));
    return report;
}

function readReport() {
    var raw = readStore("bulk_report");
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (error) { return null; }
}

// Tag có trong "Tag của bạn" nhưng chưa có count → tính 1 (thêm thủ công qua UI cài đặt)
function ensureManualCounts(currentTags) {
    (currentTags || []).forEach(function (t) {
        if (!t || isBlacklisted(t)) return;
        if (getTagCount(t) < 1) {
            var m = getFreqMap();
            var k = normKey(t);
            m[k] = { name: t, count: 1 };
            setFreqMap(m);
        }
    });
}

function execute() {
    // Thứ tự quan trọng: chặn/ghi nhận việc xóa TRƯỚC khi nhập, để tag vừa xóa không bị thêm lại
    seedDefaultBlacklist();
    reconcileTags();

    var custom = tagDbList(TAG_TABLE);
    var existing = {};
    (custom || []).forEach(function (t) { existing[normKey(t)] = 1; });

    var report = importBulk(existing);
    if (report) custom = tagDbList(TAG_TABLE) || custom;

    if (custom === null) {
        try { custom = parseTags(String(bulk_tags)); } catch (error) { custom = []; }
    }

    // Tag dạng dấu câu / nhiều từ còn sót từ trước → chặn tự động
    custom = (custom || []).filter(function (t) { return !autoBlockJunk(t); });
    ensureManualCounts(custom);

    var byKey = {};
    custom.forEach(function (t) {
        var key = normKey(t);
        if (key) byKey[key] = t;
    });

    var freq = getFreqMap();
    for (var fk in freq) {
        if (!byKey[fk] && freq[fk] && freq[fk].name && !isBlacklisted(freq[fk].name)) {
            byKey[fk] = freq[fk].name;
        }
    }

    var list = [];
    for (var key in byKey) {
        if (isBlacklisted(byKey[key])) continue;
        list.push({
            title: byKey[key],
            input: byKey[key],
            script: "homer18.js",
            _count: getTagCount(byKey[key])
        });
    }

    list.sort(function (a, b) {
        if (b._count !== a._count) return b._count - a._count;
        return String(a.title).localeCompare(String(b.title));
    });
    list.forEach(function (it) { delete it._count; });

    if (report && (report.added > 0 || report.bumped > 0 ||
            (report.dups && report.dups.length) || (report.blocked && report.blocked.length))) {
        var detail = "Lần nhập gần nhất: +" + report.added + " mới, +" + (report.bumped || 0) + " tăng count" +
            ", bỏ " + (report.dups ? report.dups.length : 0) + " trùng lặp trong lần dán" +
            (report.blocked && report.blocked.length ? ", " + report.blocked.length + " trong danh sách đen" : "") + "." +
            (report.dups && report.dups.length ? "\nTrùng trong lần dán: " + report.dups.slice(0, 40).join(", ") : "") +
            (report.blocked && report.blocked.length ? "\nDanh sách đen: " + report.blocked.slice(0, 40).join(", ") : "");
        list.unshift({
            title: "ℹ Nhập gần nhất: +" + report.added + " mới" +
                (report.bumped ? ", +" + report.bumped + " count" : "") +
                (report.blocked && report.blocked.length ? ", " + report.blocked.length + " đen" : ""),
            input: detail,
            script: "info.js"
        });
    }

    flushTagStores();
    return Response.success(list);
}
