load('config.js');

function paragraphsFrom(doc, out) {
    if (doc.select("pre#content").size() === 0) return 0;
    let pre = doc.select("pre#content").first();
    let added = 0;
    pre.select("p").forEach(function (p) {
        let cls = String(p.attr("class") || "");
        if (cls.indexOf("pline") >= 0) return;
        let text = String(p.text() || "").trim();
        let compact = text.replace(/[\s\u3000]/g, "");
        if (!compact) return;
        if (compact.indexOf("更多中文H小说尽在") >= 0) return;
        out.push("<p>" + escapeHtml(text) + "</p>");
        added++;
    });
    return added;
}

function nextContentPage(doc, currentPage) {
    let best = 0;
    doc.select("pre#content a.novel-jump, a.novel-jump").forEach(function (a) {
        let m = String(a.attr("href") || "").match(/[?&]p=(\d+)/);
        if (!m) return;
        let n = parseInt(m[1], 10);
        if (n > currentPage && (best === 0 || n < best)) best = n;
    });
    return best;
}

function execute(url) {
    url = normalizeUrl(url);
    let chapterId = idFrom(url, "n");
    if (!chapterId) return Response.error("Link chương hlib.cc không hợp lệ.");

    let paragraphs = [];
    let title = "";
    let page = 1;
    let startMatch = url.match(/[?&]p=(\d+)/);
    if (startMatch) page = parseInt(startMatch[1], 10) || 1;

    // Long chapters split over ?p=N pages; merge them into one chapter.
    for (let i = 0; i < 30; i++) {
        let pageUrl = BASE_URL + "/n/" + chapterId + (page > 1 ? "?p=" + page : "");
        let pageData = fetchPage(pageUrl);
        if (pageData.error) {
            if (paragraphs.length === 0) return Response.error(pageData.error);
            break;
        }
        if (!title) title = pageTitle(pageData.doc);
        let added = paragraphsFrom(pageData.doc, paragraphs);
        let next = nextContentPage(pageData.doc, page);
        if (added === 0 || next === 0) break;
        page = next;
    }

    if (paragraphs.length === 0) {
        return Response.error("Không đọc được nội dung chương. Trang có thể cần đăng nhập trong trình duyệt của vBook.");
    }
    return Response.success(paragraphs.join("\n"), title);
}
