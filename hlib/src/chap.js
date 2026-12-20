load('config.js');

function pageParagraphs(doc) {
    let out = [];
    if (doc.select("pre#content").size() === 0) return out;
    let pre = doc.select("pre#content").first();
    pre.select("p").forEach(function (p) {
        let cls = String(p.attr("class") || "");
        if (cls.indexOf("pline") >= 0) return;
        let text = String(p.text() || "").trim();
        let compact = text.replace(/[\s\u3000]/g, "");
        if (!compact) return;
        if (compact.indexOf("更多中文H小说尽在") >= 0) return;
        out.push("<p>" + escapeHtml(text) + "</p>");
    });
    return out;
}

// The chapter pagination bar sits outside pre#content. Its real links are
// relative (?p=N) or point back at this chapter; the numbered controls are
// buttons without hrefs, and a select lists every content page.
function nextContentPage(doc, currentPage, chapterId) {
    let best = 0;
    doc.select('a[href*="p="]').forEach(function (a) {
        let href = String(a.attr("href") || "").trim();
        if (href.indexOf("?") !== 0 && href.indexOf("/n/" + chapterId) === -1) return;
        let m = href.match(/[?&]p=(\d+)/);
        if (!m) return;
        let n = parseInt(m[1], 10);
        if (n > currentPage && (best === 0 || n < best)) best = n;
    });
    if (best > 0) return best;

    // Fallback: the page-jump select lists pages 1..N as option values.
    let total = 0;
    doc.select("select").forEach(function (sel) {
        let values = [];
        sel.select("option").forEach(function (opt) {
            let v = parseInt(String(opt.attr("value") || opt.text() || ""), 10);
            if (v > 0 && v <= 30) values.push(v);
        });
        values.sort(function (a, b) { return a - b; });
        let contiguous = values.length >= 2;
        for (let i = 0; i < values.length; i++) {
            if (values[i] !== i + 1) contiguous = false;
        }
        if (contiguous && values.length > total) total = values.length;
    });
    return total > currentPage ? currentPage + 1 : 0;
}

function execute(url) {
    url = normalizeUrl(url);
    let chapterId = idFrom(url, "n");
    if (!chapterId) return Response.error("Link chương hlib.cc không hợp lệ.");

    let paragraphs = [];
    let seenPages = {};
    let title = "";

    // Always merge from page 1 with an explicit ?p=N: a bare /n/<id> URL can
    // land on the last-read page instead of page 1, and an input link may
    // already carry ?p=2.
    let page = 1;
    for (let i = 0; i < 30; i++) {
        let pageUrl = BASE_URL + "/n/" + chapterId + "?p=" + page;
        let pageData = fetchPage(pageUrl);
        if (pageData.error) pageData = fetchPage(pageUrl);
        if (pageData.error) {
            if (paragraphs.length === 0) return Response.error(pageData.error);
            return Response.error("Chương có nhiều trang nhưng tải trang " + page + " thất bại, nội dung chưa đủ. Hãy mở lại chương để thử lại.");
        }
        if (!title) title = pageTitle(pageData.doc);

        let pageParas = pageParagraphs(pageData.doc);
        if (pageParas.length === 0) break;
        let signature = pageParas.length + "|" + pageParas[0] + "|" + pageParas[pageParas.length - 1];
        if (seenPages[signature]) break;
        seenPages[signature] = 1;
        for (let j = 0; j < pageParas.length; j++) paragraphs.push(pageParas[j]);

        let next = nextContentPage(pageData.doc, page, chapterId);
        if (next === 0) break;
        page = next;
    }

    if (paragraphs.length === 0) {
        return Response.error("Không đọc được nội dung chương. Trang có thể cần đăng nhập trong trình duyệt của vBook.");
    }
    return Response.success(paragraphs.join("\n"), title);
}
