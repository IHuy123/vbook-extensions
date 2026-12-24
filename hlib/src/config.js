let BASE_URL = "https://hlib.cc";
try {
    if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/+$/, "");
} catch (error) {
}

function normalizeUrl(url) {
    if (!url) return BASE_URL;
    url = String(url);
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    return url.replace(/^https?:\/\/(?:www\.)?[^/?#]+/i, BASE_URL);
}

function cleanText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
}

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function idFrom(url, kind) {
    let m = String(url || "").match(new RegExp("/" + kind + "/([A-Za-z0-9\\-_]+)"));
    return m ? m[1] : "";
}

// Real content markers win over Cloudflare strings that can also appear on real pages.
function blockedReason(text) {
    let s = String(text || "");
    if (!s) return "empty";
    if (s.indexOf('id="content"') >= 0) return "";
    if (s.indexOf('ul class="list-group"') >= 0) return "";
    if (s.indexOf("标签：") >= 0) return "";
    if (s.indexOf("renderSeriesSidebar") >= 0) return "";
    let titleMatch = s.match(/<title>([^<]*)<\/title>/i);
    let title = titleMatch ? titleMatch[1] : "";
    if (title.indexOf("Just a moment") >= 0) return "cf";
    if (title.indexOf("请稍候") >= 0) return "cf";
    if (title.indexOf("Performing security verification") >= 0) return "cf";
    if (s.indexOf("cf-mitigated") >= 0) return "cf";
    if (s.indexOf("cf-chl-widget") >= 0 || s.indexOf("_cf_chl_opt") >= 0) return "cf";
    if (s.indexOf("该页面需要登录后才可以访问") >= 0) return "login";
    if (s.indexOf('id="need-login"') >= 0) return "login";
    if (s.indexOf("/antibot?token=") >= 0) return "login";
    return "";
}

function blockedMessage(reason) {
    if (reason === "login") {
        return "Trang này cần đăng nhập. Hãy mở hlib.cc trong trình duyệt của vBook, tắt chế độ máy tính (Desktop Mode), đăng nhập rồi thử lại.";
    }
    if (reason === "cf") {
        return "Bị Cloudflare chặn. Hãy mở hlib.cc trong trình duyệt của vBook, tắt chế độ máy tính (Desktop Mode) để vượt qua Cloudflare, hoàn thành kiểm tra/đăng nhập rồi thử lại.";
    }
    return "Không tải được trang hlib.cc.";
}

let sharedBrowser = null;

// Cloudflare blocks plain fetch (403 "Just a moment") but the headless
// WebView passes it, so retry through the browser like the Legado source does.
function fetchViaBrowser(url) {
    try {
        if (!sharedBrowser) sharedBrowser = Engine.newBrowser();
        let doc = sharedBrowser.launch(url, 20000);
        if (!doc) return null;
        let text = "";
        try { text = String(doc.html() || ""); } catch (error) { text = String(doc); }
        if (!text) return null;
        return { doc: doc, text: text };
    } catch (error) {
        return null;
    }
}

// Returns { doc, text } or { error }.
function fetchPage(url) {
    url = normalizeUrl(url);
    let headers = {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
    };
    // Optional fallback when the in-app browser cannot pass the human check:
    // the user pastes their own hlib.cc cookie into the extension settings.
    try {
        if (COOKIE) headers["Cookie"] = String(COOKIE);
    } catch (error) {
    }
    let response = null;
    let text = "";
    let reason = "";
    try {
        response = fetch(url, {
            timeout: 20000,
            headers: headers
        });
        text = String(response.text() || "");
        reason = blockedReason(text);
        if (response.ok && !reason) return { doc: Html.parse(text), text: text };
    } catch (error) {
        // Network-level failure: fall through to the headless browser
        // instead of crashing the script.
        response = null;
    }

    let viaBrowser = fetchViaBrowser(url);
    if (viaBrowser) {
        let browserReason = blockedReason(viaBrowser.text);
        if (!browserReason) return viaBrowser;
        return { error: blockedMessage(browserReason), reason: browserReason, text: viaBrowser.text };
    }
    if (reason) return { error: blockedMessage(reason), reason: reason, text: text };
    if (response) return { error: "HTTP " + response.status + " khi tải hlib.cc" };
    return { error: "Không tải được trang hlib.cc." };
}

function authorFrom(el) {
    let author = cleanText(el.select("span.user-name-row span.text-body").first().text());
    if (!author) {
        author = cleanText(el.select('a[href*="/u/"] span.text-body').first().text());
    }
    if (!author) {
        author = cleanText(el.select('a[href*="/u/"]').first().text()).replace(/Lv\.\d+$/, "");
    }
    return cleanText(author);
}

function tagsFrom(el) {
    let tags = [];
    let seen = {};
    el.select('a[href*="/tag/"]').forEach(function (a) {
        let tag = cleanText(a.text());
        if (tag === "添加或删除标签") return;
        if (tag && !seen[tag]) {
            seen[tag] = 1;
            tags.push(tag);
        }
    });
    return tags;
}

function parseList(doc) {
    let items = [];
    let seen = {};
    doc.select("ul.list-group > li.list-group-item").forEach(function (li) {
        let chapterLink = li.select('a[href*="/n/"]').first();
        let chapterId = idFrom(chapterLink.attr("href"), "n");
        if (!chapterId) return;
        let seriesLink = li.select('a[href*="/s/"]').first();
        let seriesId = idFrom(seriesLink.attr("href"), "s");
        let key = seriesId ? "s:" + seriesId : "n:" + chapterId;
        if (seen[key]) return;
        seen[key] = 1;

        let chapterName = cleanText(chapterLink.text());
        let seriesName = cleanText(seriesLink.text());
        let author = authorFrom(li);
        let tags = tagsFrom(li);
        let intro = cleanText(li.select("span.short").first().text());
        if (intro === "/") intro = "";
        let words = cleanText(li.select("span.text-sm.text-gray").first().text());

        let description = [];
        if (author) description.push(author);
        if (seriesId && chapterName) description.push(chapterName);
        if (intro) description.push(intro);
        if (words) description.push(words);

        items.push({
            name: seriesId && seriesName ? seriesName : chapterName,
            link: BASE_URL + (seriesId ? "/s/" + seriesId : "/n/" + chapterId),
            cover: "",
            description: description.join(" · "),
            tag: tags.slice(0, 3).join(", "),
            host: BASE_URL
        });
    });
    return items;
}

// Series-only lists (/rank/s, /u/s/<id>) have no chapter links.
function parseSeriesList(doc) {
    let items = [];
    let seen = {};
    doc.select("ul.list-group > li.list-group-item").forEach(function (li) {
        let seriesLink = li.select('a[href*="/s/"]').first();
        let seriesId = idFrom(seriesLink.attr("href"), "s");
        if (!seriesId || seen[seriesId]) return;
        seen[seriesId] = 1;
        let name = cleanText(seriesLink.text()).replace(/^#\d+\s*/, "");
        if (!name) return;
        let author = authorFrom(li);
        let tags = tagsFrom(li);
        let intro = cleanText(li.select("span.short").first().text());
        if (intro === "/") intro = "";
        let meta = cleanText(li.select("span.text-sm.text-gray").first().text());
        let description = [];
        if (author) description.push(author);
        if (intro) description.push(intro);
        if (meta) description.push(meta);
        items.push({
            name: name,
            link: BASE_URL + "/s/" + seriesId,
            cover: "",
            description: description.join(" · "),
            tag: tags.slice(0, 3).join(", "),
            host: BASE_URL
        });
    });
    return items;
}

function authorIdFrom(doc) {
    let found = "";
    doc.select('a[href*="/u/"]').forEach(function (a) {
        if (found) return;
        let m = String(a.attr("href") || "").match(/\/u\/([A-Za-z0-9\-_]+)(?:[?#]|$)/);
        if (m && m[1] !== "n" && m[1] !== "s" && m[1] !== "t") found = m[1];
    });
    return found;
}

// true = following （取消关注 button), false = not following （关注 button),
// null = no follow button on the page (usually not logged in).
function followState(doc) {
    let state = null;
    doc.select("button, a.btn").forEach(function (el) {
        let label = cleanText(el.text());
        if (label === "取消关注") state = true;
        else if (label === "关注" && state === null) state = false;
    });
    return state;
}

function hasNextPage(doc, page) {
    let found = false;
    doc.select('a[href*="p="]').forEach(function (a) {
        let m = String(a.attr("href") || "").match(/[?&]p=(\d+)/);
        if (m && parseInt(m[1], 10) > page) found = true;
    });
    return found;
}

// Ranking lists change slowly and every load goes through the headless
// browser, so cache them briefly: switching Home tabs back and forth
// within a few minutes reuses the parsed list instead of refetching.
// Only /rank and /rank/s are cached — never /follow (personal feed),
// latest, tag, author or search lists.
let RANK_CACHE_TTL = 5 * 60 * 1000;

function rankCacheGet(url) {
    try {
        let raw = localStorage.getItem("hlib_rank_" + url);
        if (!raw) return null;
        let data = JSON.parse(String(raw));
        if (data && data.items && data.items.length > 0 &&
            Date.now() - data.t < RANK_CACHE_TTL) {
            return data;
        }
    } catch (error) {
    }
    return null;
}

function rankCachePut(url, items, next) {
    try {
        localStorage.setItem("hlib_rank_" + url,
            JSON.stringify({ t: Date.now(), items: items, next: next }));
    } catch (error) {
    }
}

function listResponse(path, page) {
    page = parseInt(page, 10) || 1;
    if (page < 1) page = 1;
    let url = normalizeUrl(path);
    url += (url.indexOf("?") === -1 ? "?" : "&") + "p=" + page;
    let cacheable = /\/rank(\/s)?(\?|$)/.test(url);
    if (cacheable) {
        let cached = rankCacheGet(url);
        if (cached) return Response.success(cached.items, cached.next || "");
    }
    let pageData = fetchPage(url);
    if (pageData.error) return Response.error(pageData.error);
    let seriesOnly = /\/rank\/s(\?|$)/.test(url) || /\/u\/s\//.test(url);
    let items = seriesOnly ? parseSeriesList(pageData.doc) : parseList(pageData.doc);
    if (items.length === 0 && !seriesOnly) items = parseSeriesList(pageData.doc);
    let next = items.length > 0 && hasNextPage(pageData.doc, page) ? String(page + 1) : "";
    if (cacheable && items.length > 0) rankCachePut(url, items, next);
    return Response.success(items, next);
}

function pageTitle(doc) {
    let title = cleanText(doc.select("h3.text-center").first().text());
    if (!title) title = cleanText(doc.select("div.container h3").first().text());
    if (!title) {
        title = cleanText(doc.select("title").first().text())
            .replace(/\s*[-|]\s*H图书馆.*$/, "")
            .replace(/\s*[-|]\s*H thư viện.*$/i, "");
    }
    return title;
}
