let BASE_URL = "https://www.book18.org";

// Accept DOMAIN however the user typed it: "book18.org", "www.book18.org/",
// "//book18.org", "https://www.book18.org/some/path" all become the origin.
function normalizeDomain(value) {
let d = String(value || "").trim();
if (!d) return "";
if (d.indexOf("//") === 0) d = "https:" + d;
if (!/^https?:\/\//i.test(d)) d = "https://" + d;
let m = d.match(/^(https?:\/\/[^\/\?#]+)/i);
return m? m[1].replace(/\/+$/, ""): "";
}

try {
let domain = normalizeDomain(DOMAIN);
if (domain) BASE_URL = domain;
} catch (error) {
}

// Resolve any href the site returns to an absolute URL on BASE_URL:
// absolute (host swapped to BASE_URL so a domain move keeps working),
// protocol-relative, root-relative, and bare relative paths.
function absUrl(href) {
let url = String(href || "").trim();
if (!url) return "";
if (url.indexOf("//") === 0) url = "https:" + url;
if (/^https?:\/\//i.test(url)) {
return url.replace(/^https?:\/\/[^\/\?#]+/i, BASE_URL);
}
if (url.indexOf("/") === 0) return BASE_URL + url;
return BASE_URL + "/" + url;
}

function normalizeUrl(url) {
return absUrl(url);
}

// Parse a list of books. Skips pagination links (Next/Previous/page numbers)
// and de-duplicates by link. Titles are cleaned ("催眠神瞳(286-290)作者：世間"
// -> name "催眠神瞳", description "作者：世間 · tới phần 290").
function parseBooks(doc, selector) {
let items = [];
let seen = {};
doc.select(selector).forEach(function (el) {
let a = el.select("a").first();
let name = a.text().trim();
let href = a.attr("href");
if (!name ||!href) return;
if (/[?&]page=/.test(href)) return;
let link = absUrl(href);
if (seen[link]) return;
seen[link] = true;
let info = parseSeries(name);
items.push({
name: info.display || name,
link: link,
description: seriesDescription(info),
host: BASE_URL
});
});
return items;
}

function seriesDescription(info) {
let parts = [];
if (info.author) parts.push("作者：" + info.author);
if (info.num >= 0) parts.push("tới phần " + info.num);
if (info.status) parts.push(info.status);
return parts.join(" · ");
}

// Build a paged list URL; picks "?" or "&" depending on the input.
function listUrl(input, page, perPage) {
let base = absUrl(input);
let url = base + (base.indexOf("?") === -1? "?": "&") + "page=" + page;
return perPage? url + "&per-page=" + perPage: url;
}

// fetch with a bounded timeout (runtime default is 120s).
let FETCH_TIMEOUT = 30000;
function fetchPage(url) {
return fetch(url, { timeout: FETCH_TIMEOUT });
}

// Fetch one list page; if the site answers 400, retry without per-page and
// remember the rejection so later pages skip the doomed request.
function fetchList(input, page, perPage) {
if (perPage) {
try {
if (cacheStorage.getItem("perpage_rejected:" + perPage)) perPage = 0;
} catch (e) {
}
}
let r = fetchPage(listUrl(input, page, perPage));
if (r.ok || r.status!== 400 ||!perPage) return r;
try {
cacheStorage.setItem("perpage_rejected:" + perPage, "1");
} catch (e) {
}
return fetchPage(listUrl(input, page, 0));
}

// Split a title like "催眠神瞳(286-290)作者：世間" into a series key, volume
// number, author, a cleaned display title, and a completion status.
function parseSeries(name) {
let author = "";
let base = name;
let m = name.match(/作\s*者\s*[：:]\s*(.*)$/);
if (m) {
author = m[1].replace(/\s+/g, "");
base = name.substring(0, name.indexOf(m[0]));
}
let num = -1;
let status = "";
(base.match(/[（(][^）)]*[）)]/g) || []).forEach(function (p) {
if (/^[（(]\s*\d+(?:\s*[-~－～至]\s*\d+)?\s*[）)]$/.test(p)) {
(p.match(/\d+/g) || []).forEach(function (x) { num = Math.max(num, parseInt(x));});
}
if (/全本|完結|完结/.test(p)) status = "全本";
});
let t = base.match(/[-－]\s*(\d+)\s*$/);
if (t) num = Math.max(num, parseInt(t[1]));

// Display title: drop the numeric/status parentheses and trailing volume
// number, keep everything else (including meaningful bracket text).
let display = base
.replace(/[（(]\s*\d+(?:\s*[-~－～至]\s*\d+)?\s*[）)]/g, "")
.replace(/[（(][^）)]*(?:全本|完結|完结)[^）)]*[）)]/g, "")
.replace(/[-－]\s*\d+\s*$/, "")
.replace(/\s+/g, " ")
.trim();

let title = base.replace(/[（(][^）)]*[）)]/g, "").replace(/[-－]\s*\d+\s*$/, "")
.replace(/[\[\]《》]/g, "").replace(/\s+/g, "").toLowerCase();
return {
key: (title || name) + "|" + author,
num: num,
author: author,
display: display,
status: status
};
}

// Keep one entry per series: the one with the largest volume number (ties: newest id).
// Series already shown on earlier pages of the same list are dropped too.
// Items arrive with cleaned titles, so author/volume are recovered from the
// description parseBooks built ("作者：X · tới phần N").
function dedupeSeries(items, scope, page) {
let seen = {};
let cacheKey = "series:" + scope;
try {
if (page!== "1") {
let raw = cacheStorage.getItem(cacheKey);
if (raw) seen = JSON.parse(raw);
}
} catch (e) {
seen = {};
}

let result = [];
let index = {};
items.forEach(function (it) {
let s = parseSeries(it.name);
let desc = String(it.description || "");
if (!s.author) {
let am = desc.match(/作者：([^·]+)/);
if (am) {
s.author = am[1].trim();
s.key = s.key.replace(/\|.*$/, "|" + s.author);
}
}
if (s.num < 0) {
let nm = desc.match(/tới phần\s*(\d+)/);
if (nm) s.num = parseInt(nm[1]);
}
if (seen[s.key]) return;
let idm = it.link.match(/(\d+)\/?$/);
let cur = { item: it, key: s.key, num: s.num, id: idm? parseInt(idm[1]): 0};
let at = index[s.key];
if (at === undefined) {
index[s.key] = result.length;
result.push(cur);
} else {
let old = result[at];
if (cur.num > old.num || (cur.num === old.num && cur.id > old.id)) result[at] = cur;
}
});

result.forEach(function (r) { seen[r.key] = 1;});
try {
cacheStorage.setItem(cacheKey, JSON.stringify(seen));
} catch (e) {
}
return result.map(function (r) { return r.item;});
}
