load('config.js');

function execute() {
    let slugs = null;
    try {
        let cached = localStorage.getItem("tp_genres3");
        if (cached) {
            let c = JSON.parse(cached);
            if (c && c.t && (Date.now() - c.t) < 7 * 24 * 3600 * 1000 && c.slugs && c.slugs.length > 50) slugs = c.slugs;
        }
    } catch (e) {}
    if (!slugs) {
        try {
            let r = httpGet(BASE_URL + "/");
            if (r.ok) {
                let html = String(r.text());
                let seen = {}, found = [];
                let rx = /href="\/niche\/([a-z0-9\-]+)"/g, m;
                while ((m = rx.exec(html)) !== null) {
                    if (!seen[m[1]]) { seen[m[1]] = true; found.push(m[1]); }
                }
                if (found.length > 50) {
                    slugs = found;
                    try { localStorage.setItem("tp_genres3", JSON.stringify({ t: Date.now(), slugs: slugs })); } catch (e) {}
                }
            }
        } catch (e) {}
    }
    if (!slugs) slugs = Object.keys(NICHE_NAMES);
    let presets = ["dance", "gym", "bikini", "lingerie", "tattoo", "glasses", "redhead"].map(function (q) {
        return { title: "Tìm: " + q, input: q, script: "search.js" };
    });
    return Response.success(presets.concat(slugs.filter(function (slug) { return HOME_NICHES.indexOf(slug) < 0; }).map(function (slug) {
        return {
            title: nicheName(slug), input: "niche:" + slug, script: "list.js",
            cover: "https://userpic.redgifs.com/niches/thumbnails/" + slug + ".jpg#referrerpolicy=no-referrer"
        };
    })));
}
