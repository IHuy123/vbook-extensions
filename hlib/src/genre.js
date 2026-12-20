load('config.js');

let CACHE_KEY = "hlib_genre_tags";
let CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
let FALLBACK_TAGS = [
    "NTR", "纯爱", "人妻", "巨乳", "御姐", "熟女", "乱伦", "丝袜", "百合", "校园",
    "都市", "同人", "二次元", "常识修改", "隐奸", "催眠", "露出", "调教", "母女", "后宫",
    "斗罗大陆", "火影", "原神", "崩坏", "明日方舟", "fate", "碧蓝航线", "反差", "下克上", "痴女"
];

function tagChips(tags) {
    return tags.map(function (tag) {
        return { title: tag, input: "/tag/" + encodeURIComponent(tag), script: "list.js" };
    });
}

function cachedTags() {
    try {
        let raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        let data = JSON.parse(String(raw));
        if (data && data.tags && data.tags.length > 0 && Date.now() - data.t < CACHE_TTL) {
            return data.tags;
        }
    } catch (error) {
    }
    return null;
}

function execute() {
    let cached = cachedTags();
    if (cached) return Response.success(tagChips(cached));

    // Top 100 hot tags from /tag; the full directory has ~2500 tags over
    // 25 pages, too slow to scrape through the headless browser each time.
    let pageData = fetchPage(BASE_URL + "/tag");
    if (!pageData.error) {
        let tags = [];
        let seen = {};
        pageData.doc.select('a[href*="/tag/"]').forEach(function (a) {
            let href = String(a.attr("href") || "");
            if (/\/tag\/(search|relation|mute)/.test(href)) return;
            let tag = cleanText(a.text());
            if (tag && !seen[tag] && tags.length < 100) {
                seen[tag] = 1;
                tags.push(tag);
            }
        });
        if (tags.length >= 20) {
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), tags: tags }));
            } catch (error) {
            }
            return Response.success(tagChips(tags));
        }
    }
    return Response.success(tagChips(FALLBACK_TAGS));
}
