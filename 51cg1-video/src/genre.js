load('config.js');
// Categories are scraped from the homepage navigation (/category/<slug>/),
// so new sections on the site show up without an extension update.
function execute() {
    let genres = [];
    let seen = {};
    let response = fetch(BASE_URL + "/");
    if (response.ok) {
        let doc = response.html();
        doc.select("a[href*='/category/']").forEach(function (a) {
            let m = String(a.attr("href") || "").match(/\/category\/([^\/\?#]+)\/?(?:\?|#|$)/);
            if (!m) return;
            let slug = m[1];
            if (/^\d+$/.test(slug) || seen[slug]) return;
            let title = cleanText(a.text());
            if (!title || title.length > 40) return;
            seen[slug] = true;
            genres.push({ title: title, input: "/category/" + slug + "/", script: "search.js" });
        });
    }
    if (genres.length === 0) {
        genres = [
            { title: "今日吃瓜", input: "/category/wpcz/", script: "search.js" },
            { title: "AI成人短剧", input: "/category/cbdj/", script: "search.js" }
        ];
    }
    return Response.success(genres);
}
