load('config.js');

function chaptersFrom(doc, seen, chapters) {
    let containers = [
        "#s-pages li.list-group-item",
        "#read-sidebar-nav-mount li.list-group-item"
    ];
    let items = null;
    for (let i = 0; i < containers.length; i++) {
        let found = doc.select(containers[i]);
        if (found.size() > 0) {
            items = found;
            break;
        }
    }
    if (!items) items = doc.select("ul.list-group > li.list-group-item");

    let added = 0;
    items.forEach(function (li) {
        let link = li.select('a[href*="/n/"]').first();
        let chapterId = idFrom(link.attr("href"), "n");
        let title = cleanText(link.text());
        if (!chapterId) {
            let current = li.select("span#cur-s-page").first();
            title = cleanText(current.text());
            chapterId = idFrom(current.attr("data-id") || current.attr("href"), "n");
        }
        if (!chapterId || seen[chapterId]) return;
        seen[chapterId] = 1;
        title = title.replace(/^#\d+[\s\u00a0]*/, "");
        chapters.push({
            name: title || chapterId,
            url: BASE_URL + "/n/" + chapterId,
            description: "",
            lock: false,
            pay: false,
            host: BASE_URL
        });
        added++;
    });
    return added;
}

function execute(url) {
    url = normalizeUrl(url);
    let seriesId = idFrom(url, "s");
    let chapterId = idFrom(url, "n");
    let seen = {};
    let chapters = [];

    if (seriesId) {
        // Series pages may paginate the chapter list with ?p=N.
        for (let page = 1; page <= 10; page++) {
            let pageData = fetchPage(url + "?p=" + page);
            if (pageData.error) {
                if (page === 1) return Response.error(pageData.error);
                break;
            }
            let added = chaptersFrom(pageData.doc, seen, chapters);
            if (added === 0 || !hasNextPage(pageData.doc, page)) break;
        }
        if (chapters.length === 0) {
            return Response.error("Không đọc được mục lục series. Trang có thể cần đăng nhập trong trình duyệt của vBook.");
        }
        return Response.success(chapters);
    }

    if (chapterId) {
        // A chapter page loads its series sidebar JSON from this endpoint:
        // { seriesTitle, seriesId, items: [{ _id, title, seriesOrder }] }
        let sidebar = fetchPage(BASE_URL + "/n/" + chapterId + "/read-sidebar/series");
        if (!sidebar.error) {
            try {
                let raw = cleanText(sidebar.doc.select("pre").first().text());
                let json = JSON.parse(raw);
                let items = json && json.items ? json.items : [];
                for (let i = 0; i < items.length; i++) {
                    let itemId = String(items[i]._id || "");
                    if (!itemId || seen[itemId]) continue;
                    seen[itemId] = 1;
                    chapters.push({
                        name: cleanText(items[i].title) || itemId,
                        url: BASE_URL + "/n/" + itemId,
                        description: "",
                        lock: false,
                        pay: false,
                        host: BASE_URL
                    });
                }
                if (chapters.length > 0) return Response.success(chapters);
            } catch (error) {
                seen = {};
                chapters = [];
            }
        }
        let pageData = fetchPage(url);
        if (pageData.error) return Response.error(pageData.error);
        chaptersFrom(pageData.doc, seen, chapters);
        // The chapter page list can contain recommendations; keep only this
        // chapter unless the sidebar above proved a real series list.
        let title = pageTitle(pageData.doc) || chapterId;
        return Response.success([{
            name: title.replace(/^#\d+[\s\u00a0]*/, ""),
            url: BASE_URL + "/n/" + chapterId,
            description: "",
            lock: false,
            pay: false,
            host: BASE_URL
        }]);
    }

    return Response.error("Link hlib.cc không hợp lệ.");
}
