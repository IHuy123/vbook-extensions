load('config.js');
function execute() {
    let genres = [
        { title: "都市激情", input: "/category/15", script: "cate.js" },
        { title: "家庭亂倫", input: "/category/6", script: "cate.js" },
        { title: "人妻交換", input: "/category/18", script: "cate.js" },
        { title: "另類小說", input: "/category/17", script: "cate.js" },
        { title: "校園春色", input: "/category/16", script: "cate.js" },
        { title: "亂倫文學", input: "/category/23", script: "cate.js" },
        { title: "學生校園", input: "/category/4", script: "cate.js" },
        { title: "人妻熟女", input: "/category/11", script: "cate.js" },
        { title: "都市生活", input: "/category/5", script: "cate.js" },
        { title: "人妻文學", input: "/category/25", script: "cate.js" },
        { title: "另類文學", input: "/category/21", script: "cate.js" },
        { title: "強暴虐待", input: "/category/7", script: "cate.js" },
        { title: "動漫改編", input: "/category/13", script: "cate.js" },
        { title: "武俠科幻", input: "/category/9", script: "cate.js" },
        { title: "名人明星", input: "/category/12", script: "cate.js" },
		{ title: "變身系列", input: "/category/8", script: "cate.js" },
		{ title: "經驗故事", input: "/category/10", script: "cate.js" },
		{ title: "另類其它", input: "/category/14", script: "cate.js" },
		{ title: "學園文學", input: "/category/22", script: "cate.js" },
		{ title: "短篇文學", input: "/category/24", script: "cate.js" },
		{ title: "性知識", input: "/category/31", script: "cate.js" },
		{ title: "制服文學", input: "/category/27", script: "cate.js" },
		{ title: "正妹文學", input: "/category/28", script: "cate.js" },
		{ title: "武俠文學", input: "/category/26", script: "cate.js" },
		{ title: "異國文學", input: "/category/30", script: "cate.js" },
		{ title: "未分類文章", input: "/category/20", script: "cate.js" },
		{ title: "3P文學", input: "/category/29", script: "cate.js" },
		{ title: "亂倫文章", input: "/category/19", script: "cate.js" }
    ];

    // Keywords: appended after the categories. The list changes slowly, so it
    // is cached for 7 days; a stale cache is still used if the fetch fails.
    let keywords = loadKeywords();
    keywords.forEach(function (k) {
        genres.push({ title: k.title, input: k.input, script: "keyword.js" });
    });
    return Response.success(genres);
}

function loadKeywords() {
    let cacheKey = "genre_keywords_v1";
    let ttl = 7 * 24 * 60 * 60 * 1000;
    let cached = null;
    try {
        let raw = cacheStorage.getItem(cacheKey);
        if (raw) cached = JSON.parse(raw);
    } catch (e) {
        cached = null;
    }
    if (cached && cached.items && cached.items.length > 0 &&
        new Date().getTime() - cached.t < ttl) {
        return cached.items;
    }

    let items = [];
    try {
        let response = fetchPage(BASE_URL + "/node/keywords");
        if (response.ok) {
            let seen = {};
            response.html().select('a[href*="/node/index?q="]').forEach(function (a) {
                let title = a.text().trim();
                let href = a.attr("href");
                if (!title || !href || seen[href]) return;
                seen[href] = true;
                let input = href.replace(/^https?:\/\/[^\/]+/i, "");
                if (input.indexOf("/") !== 0) input = "/" + input;
                items.push({ title: title, input: input });
            });
        }
    } catch (e) {
        items = [];
    }

    if (items.length > 0) {
        try {
            cacheStorage.setItem(cacheKey, JSON.stringify({
                t: new Date().getTime(),
                items: items
            }));
        } catch (e) {
        }
        return items;
    }
    // Fetch failed or came back empty: fall back to the stale cache if any.
    return cached && cached.items ? cached.items : [];
}
