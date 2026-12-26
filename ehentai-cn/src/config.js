let BASE_URL = "https://e-hentai.org";
try {
    if (DOMAIN) BASE_URL = String(DOMAIN).trim().replace(/\/+$/, "");
} catch (error) {
}

// f_cats is a bitmask of EXCLUDED categories (total 1023).
// Doujinshi=2, Manga=4 -> keep both: 1023-2-4=1017.
let CATS_BOTH = "1017";
// Doujinshi + Manga + Misc (Misc=1): chip/free-text search, so authors
// whose works are Misc (e.g. 3D) still return results.
let CATS_DMM = "1016";
let CHINESE = "language:chinese$";
// Galleries flagged "Offensive For Everyone" return a Content Warning page
// instead of the gallery unless this cookie is sent.
let NW_HEADERS = { Cookie: "nw=1" };

function normalizeUrl(url) {
    if (!url) return url;
    url = String(url);
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    return url.replace(/^https?:\/\/(?:www\.)?[^\/\?#]+/i, BASE_URL);
}

function absUrl(path) {
    if (!path) return "";
    path = String(path).trim();
    if (path.indexOf("http://") === 0 || path.indexOf("https://") === 0) return path;
    if (path.indexOf("//") === 0) return "https:" + path;
    if (path.charAt(0) === "/") return BASE_URL + path;
    return BASE_URL + "/" + path;
}

function listUrl(cats, query, extra) {
    let q = query || CHINESE;
    let url = BASE_URL + "/?f_cats=" + (cats || CATS_BOTH) + "&f_search=" + encodeURIComponent(q);
    if (extra) url += extra;
    return url;
}

function fetchDoc(url) {
    let response = fetch(url, { timeout: 30000 });
    if (!response.ok) return null;
    return response.html();
}

// Parse a gallery list page (Compact markup). Cover thumb is embedded
// in .glthumb even in Compact mode. Next page is a cursor: ?next=<gid>.
function parseList(doc) {
    let items = [];
    let seen = {};
    doc.select("table.itg tr").forEach(function (row) {
        let a = row.select(".gl3c a").first();
        let href = a ? (a.attr("href") || "") : "";
        if (!href || href.indexOf("/g/") === -1) return;
        if (seen[href]) return;
        seen[href] = true;
        let name = row.select(".glink").text().trim();
        if (!name) name = a.text().trim();
        let coverImg = row.select(".glthumb img").first();
        // Lazy-loaded: real cover is in data-src, src is a 1px placeholder gif.
        let cover = coverImg.attr("data-src") || coverImg.attr("src") || "";
        if (cover.indexOf("data:") === 0) cover = "";
        let cat = row.select(".gl1c").text().trim();
        let uploader = row.select(".gl4c a").text().trim();
        let pages = "";
        let m = row.select(".gl4c").text().match(/(\d+)\s*pages/);
        if (m) pages = m[1] + " trang";
        let date = "";
        let dm = row.select(".gl2c").text().match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
        if (dm) date = dm[0];
        let desc = [cat, pages, uploader, date].filter(function (s) { return s; }).join(" · ");
        // Toplist rows carry a rank/score cell and language tags.
        let rank = "", score = "", chinese = false;
        let rm = row.select("td").first().text().trim().match(/^#(\d+)\s+([\d,]+)/);
        if (rm) { rank = rm[1]; score = rm[2].replace(/,/g, "."); }
        row.select(".gt").forEach(function (g) {
            if ((g.attr("title") || "") === "language:chinese") chinese = true;
        });
        items.push({
            name: name,
            cover: cover ? absUrl(cover) + "#referrerpolicy=no-referrer" : "",
            link: absUrl(href),
            description: desc,
            tag: cat,
            host: BASE_URL,
            _rank: rank,
            _score: score,
            _chinese: chinese
        });
    });
    let next = "";
    doc.select("a").forEach(function (el) {
        let h = el.attr("href") || "";
        if (!next && h.indexOf("next=") !== -1 && el.text().indexOf("Next") !== -1) next = absUrl(h);
    });
    return { items: items, next: next };
}

function galleryLength(doc) {
    let len = 0;
    doc.select("#gdd tr").forEach(function (el) {
        let m = el.text().match(/Length:\s*(\d+)\s*pages/);
        if (m) len = parseInt(m[1], 10);
    });
    return len;
}

function tagQuery(ns, tag) {
    if (tag.indexOf(" ") !== -1) return ns + ":\"" + tag + "\"$";
    return ns + ":" + tag + "$";
}
