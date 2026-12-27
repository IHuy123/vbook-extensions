let BASE_URL = "https://tikporn.co";
try { if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/+$/, ""); } catch (e) {}
let QUALITY_PREF = "SD";
try { if (QUALITY) QUALITY_PREF = String(QUALITY); } catch (e) {}
let VERTICAL_ONLY = true;
try { if (VERTICAL) VERTICAL_ONLY = String(VERTICAL) !== "Tắt"; } catch (e) {}
let DURATION_PREF = "all";
try { if (DURATION) { let dv = String(DURATION); if (dv.indexOf("Ngắn") === 0) DURATION_PREF = "short"; else if (dv.indexOf("Dài") === 0) DURATION_PREF = "long"; } } catch (e) {}
let ORDER_PREF = "top";
try { if (ORDER && String(ORDER) === "Mới nhất") ORDER_PREF = "latest"; } catch (e) {}

var MEDIA_PROXY = "https://media.tikporn.co/api/video?url=";

// Chuyen muc pho bien (tab Home + tron Thinh hanh)
// 11 chuyen muc hot nhat theo nguoi theo doi (khao sat 27/12/2026) -> tab Home
var HOME_NICHES = ["homemade", "milf", "tik-tok", "titty-drop", "rough-sex",
    "real-orgasms", "just-boobs", "petite-chicks", "pussy", "creampies", "thick-booty"];
var POPULAR = HOME_NICHES.concat(["amateur-girls", "real-couples", "latinas",
    "onlyfans-creators", "fit-girls", "curvy-chicks", "redheads", "blowjobs",
    "pale-girls", "porn-in-a-minute", "anal-sex"]);

// Ten hien thi cho slug da biet; slug la tu dong viet hoa
var NICHE_NAMES = {
    "just-boobs": "Just Boobs", "blowjobs": "Blowjobs", "thick-booty": "Thick Booty",
    "lips-that-grip": "Lips That Grip", "real-orgasms": "Real Orgasms",
    "amateur-girls": "Amateur Girls", "tik-tok": "Tik Tok", "real-couples": "Real Couples",
    "rough-sex": "Rough Sex", "creampies": "Creampies",
    "girls-finishing-the-job": "Girls Finishing The Job", "goth-girls": "Goth Girls",
    "phat-ass-white-girls": "Phat Ass White Girls", "latinas": "Latinas",
    "anal-sex": "Anal Sex", "on-all-fours": "On All Fours", "at-work": "At Work",
    "money-shots": "Money Shots", "horny-cougars": "Horny Cougars", "squirters": "Squirters",
    "face-fucking": "Face Fucking", "hotwife-lifestyle": "Hotwife Lifestyle",
    "girls-with-glasses": "Girls With Glasses", "curvy-chicks": "Curvy Chicks",
    "nsfw-cosplay": "NSFW Cosplay", "she-fucks-him": "She Fucks Him",
    "freeuse-fantasy": "Freeuse Fantasy", "pussy-from-behind": "Pussy From Behind",
    "redheads": "Redheads", "fit-girls": "Fit Girls",
    "bigger-than-you-thought": "Bigger Than You Thought", "girl-on-girl": "Girl on Girl",
    "femboys": "Femboys", "transparent-clothing": "Transparent Clothing",
    "trans-women": "Trans Women", "petite-chicks": "Petite Chicks",
    "busty-asians": "Busty Asians", "upskirt-tease": "Upskirt Tease", "dildos": "Sex Toys",
    "pale-girls": "Pale Girls", "korean-nsfw": "Korean NSFW",
    "hot-girls-with-tattoos": "Hot Girls With Tattoos", "facials": "Facials",
    "porn-in-a-minute": "Porn in 60 Seconds", "sexy-lingerie": "Sexy Lingerie",
    "girls-in-yoga-pants": "Girls In Yoga Pants", "group-sex-parties": "Group Sex Parties",
    "ass-clap": "Ass Clap", "pussy-spreading": "Pussy Spreading", "titty-drop": "TittyDrop",
    "jiggle-fuck": "JiggleFuck", "ebony-girls": "Ebony Girls",
    "girls-showering": "Girls Showering", "real-bdsm": "Real BDSM",
    "hold-the-moan": "Hold The Moan", "japanese-nsfw": "Japanese NSFW",
    "tiny-tits": "Tiny Tits", "oil-porn": "Oiled", "indian-babes": "Indian Babes",
    "selfies": "Selfies", "wearing-stockings": "Wearing Stockings",
    "chubby-girls": "Chubby Girls", "thongs": "Thongs", "cam-girls": "Cam Girls",
    "bikinis": "Bikinis", "3-somes": "3Somes", "exposed-in-public": "Exposed In Public",
    "bubble-butt": "Bubble Butt", "trans-cumshots": "Trans Cumshots",
    "onlyfans-creators": "OnlyFans Creators", "female-masturbation": "Female Masturbation",
    "hairy-girls": "Hairy Girls", "bigtits": "Big Tits",
    "real-girls-on-tiktok": "Real Girls on TikTok", "homemade": "Homemade", "e-girls": "E-Girls"
};

function nicheName(slug) {
    if (NICHE_NAMES[slug]) return NICHE_NAMES[slug];
    return String(slug).split("-").map(function (w) {
        if (!w) return w;
        if (w === "nsfw") return "NSFW";
        return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(" ");
}

function httpGet(url) {
    return fetch(url, {
        headers: {
            "User-Agent": UserAgent.chrome(),
            "Referer": BASE_URL + "/",
            "Accept-Language": "en-US,en;q=0.9"
        },
        timeout: 30000
    });
}

// Goi API JSON cua site (chuyen tiep RedGIFs). Thu lai 1 lan khi bi gioi han toc do.
function api(path) {
    let url = BASE_URL + "/api/proxy?path=" + encodeURIComponent(path);
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            let r = httpGet(url);
            if (r.ok) {
                let d = r.json();
                if (d && !d.error && !d._ratelimited) return d;
                if (d && d.gifs && d.gifs.length) return d;
            }
        } catch (e) {}
        if (attempt === 0) { try { sleep(4000); } catch (e) {} }
    }
    return null;
}

function shortNum(n) {
    n = parseInt(n, 10);
    if (isNaN(n)) return "";
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
}

function fmtDur(sec) {
    sec = Math.round(parseFloat(sec) || 0);
    if (sec <= 0) return "";
    let m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
}

function cleanTags(tags) {
    let out = [];
    (tags || []).forEach(function (t) {
        t = String(t || "").trim();
        if (t && !/teen|18 years/i.test(t)) out.push(t);
    });
    return out;
}

// id trong API la chu thuong; file media dung CamelCase suy tu url sd/hd/poster
function camelId(g) {
    let urls = g.urls || {};
    let src = urls.sd || urls.hd || urls.poster || urls.thumbnail || "";
    let m = String(src).match(/media\.redgifs\.com\/([A-Za-z0-9]+?)(?:-(?:mobile|poster|silent))?\.(?:mp4|jpg|webp)/);
    return m ? m[1] : String(g.id || "");
}

function clipLink(id, user) {
    return BASE_URL + "/clip/" + id + (user ? "?u=" + encodeURIComponent(user) : "");
}

// Chi giu 1 khoa duy nhat cho thong tin clip, toi da 200 clip gan nhat
function saveMeta(id, meta) {
    try {
        let store = JSON.parse(localStorage.getItem("tp_meta_store") || "{}");
        store[String(id).toLowerCase()] = meta;
        let keys = Object.keys(store);
        while (keys.length > 200) { delete store[keys.shift()]; }
        localStorage.setItem("tp_meta_store", JSON.stringify(store));
        // Don cac khoa cu dang tp_meta_<id> cua ban truoc
        for (let i = localStorage.length - 1; i >= 0; i--) {
            let k = localStorage.key(i);
            if (k && k.indexOf("tp_meta_") === 0 && k !== "tp_meta_store") localStorage.removeItem(k);
            if (k && k.indexOf("tp_list_") === 0) localStorage.removeItem(k);
        }
    } catch (e) {}
}

function loadMeta(id) {
    try {
        let store = JSON.parse(localStorage.getItem("tp_meta_store") || "{}");
        return store[String(id).toLowerCase()] || null;
    } catch (e) { return null; }
}

function gifToItem(g) {
    let id = camelId(g);
    if (!id) return null;
    let user = String(g.userName || "");
    let tags = cleanTags(g.tags);
    let niches = (g.niches || []).filter(function (n) { return n && n !== "pussy"; });
    let urls = g.urls || {};
    saveMeta(id, {
        user: user, duration: g.duration || 0, views: g.views || 0, likes: g.likes || 0,
        tags: tags.slice(0, 6), niches: niches.slice(0, 5),
        width: g.width || 0, height: g.height || 0,
        createDate: g.createDate || 0, verified: !!g.verified,
        hasAudio: !!g.hasAudio, desc: String(g.description || "").slice(0, 120)
    });
    let desc = [];
    let d = fmtDur(g.duration);
    if (d) desc.push(d);
    if (g.views) desc.push(shortNum(g.views) + " lượt xem");
    if (tags.length) desc.push(tags.slice(0, 3).join(", "));
    return {
        name: user ? "@" + user : "Clip " + id,
        cover: (urls.thumbnail || urls.poster || ("https://media.redgifs.com/" + id + "-poster.jpg")) + "#referrerpolicy=no-referrer",
        link: clipLink(id, user),
        description: desc.join(" · "),
        tag: d,
        type: "short",
        host: BASE_URL
    };
}

function keepGif(g) {
    if (!g || !g.id) return false;
    if (DURATION_PREF === "short" && (g.duration || 0) > 15) return false;
    if (DURATION_PREF === "long" && (g.duration || 0) <= 30) return false;
    if (VERTICAL_ONLY && g.width > 0 && g.height > 0 && g.width / g.height > 1.2) return false;
    let tags = cleanTags(g.tags);
    if ((g.tags || []).length && !tags.length) return false;
    return true;
}

// kind: niche | user | search | mix ; page bat dau tu 1
function listClips(kind, value, page) {
    page = parseInt(page, 10) || 1;
    let cacheKey = "tp_list4_" + kind + ":" + value + ":" + page;
    if (page === 1) {
        try {
            let c = JSON.parse(localStorage.getItem(cacheKey) || "null");
            if (c && c.t && (Date.now() - c.t) < 10 * 60 * 1000 && c.items && c.items.length) return c;
        } catch (e) {}
    }
    let gifs = [], pages = 1;

    if (kind === "mix") {
        // Thinh hanh: moi trang 1 chuyen muc pho bien luan phien, chi 1 luot goi API
        let slug = POPULAR[(page - 1) % POPULAR.length];
        let apiPage = Math.floor((page - 1) / POPULAR.length) + 1;
        let d = api("niches/" + slug + "/gifs?count=30&page=" + apiPage + "&order=" + ORDER_PREF);
        if (!d) return null;
        gifs = d.gifs || [];
        pages = page + 1;
        if (!gifs.length) return null;
    } else {
        let path;
        if (kind === "niche") path = "niches/" + value + "/gifs?count=30&page=" + page + "&order=" + ORDER_PREF;
        else if (kind === "user") path = "users/" + encodeURIComponent(value) + "/search?count=30&page=" + page + "&order=" + ORDER_PREF;
        else path = "gifs/search?search_text=" + encodeURIComponent(value) + "&count=30&page=" + page + "&order=" + ORDER_PREF;
        let d = api(path);
        if (d) { gifs = d.gifs || []; pages = parseInt(d.pages, 10) || 1; }
        if (!gifs.length && kind === "user" && page === 1) {
            // Duong du phong cua chinh site khi users/search rong/bi gioi han
            try {
                let r = httpGet(BASE_URL + "/api/proxy?creator_vids=" + encodeURIComponent(value));
                if (r.ok) {
                    let cd = r.json();
                    if (cd && cd.gifs && cd.gifs.length) { gifs = cd.gifs.slice(0, 30); pages = 1; }
                }
            } catch (e) {}
        }
        if (!gifs.length && kind === "search" && page === 1) {
            let slug = String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
            if (slug) {
                let nd = api("niches/" + slug + "/gifs?count=30&page=1&order=" + ORDER_PREF);
                if (nd && nd.gifs && nd.gifs.length) { gifs = nd.gifs; pages = parseInt(nd.pages, 10) || 1; }
            }
        }
        if (!d && !gifs.length) return null;
    }

    let items = [], seenIds = {};
    let seenBefore = {};
    try {
        (JSON.parse(localStorage.getItem("tp_seen") || "[]")).forEach(function (x) { seenBefore[x] = true; });
    } catch (e) {}
    gifs.forEach(function (g) {
        if (!keepGif(g) || seenIds[g.id]) return;
        if (page > 1 && seenBefore[g.id]) return;
        seenIds[g.id] = true;
        let it = gifToItem(g);
        if (it) items.push(it);
    });
    try {
        let seenArr = Object.keys(seenBefore).concat(Object.keys(seenIds));
        if (seenArr.length > 500) seenArr = seenArr.slice(seenArr.length - 500);
        localStorage.setItem("tp_seen", JSON.stringify(seenArr));
    } catch (e) {}
    let next = (items.length && page < pages) ? String(page + 1) : "";
    let result = { items: items, next: next };
    if (page === 1 && items.length) {
        try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), items: items, next: next })); } catch (e) {}
    }
    return result;
}

function listResponse(kind, value, page) {
    let r = listClips(kind, value, page);
    if (!r) return Response.error("Không tải được dữ liệu từ tikporn.co, thử lại sau ít phút");
    return Response.success(r.items, r.next);
}

// Du phong khi API chet: doc luoi .np-thumb tren trang HTML chuyen muc/kenh
function htmlFallback(path) {
    try {
        let r = httpGet(BASE_URL + path);
        if (!r.ok) return null;
        let doc = r.html();
        let items = [], seen = {};
        doc.select(".np-thumb").forEach(function (el) {
            let img = el.select("img").first();
            if (!img) return;
            let src = img.attr("src") || img.attr("data-src") || "";
            let m = String(src).match(/media\.redgifs\.com\/([A-Za-z0-9]+?)(?:-(?:mobile|poster|silent))?\.(?:mp4|jpg|webp)/);
            if (!m || seen[m[1]]) return;
            seen[m[1]] = true;
            let alt = String(img.attr("alt") || "");
            let am = alt.match(/^(.*?)\s+porn by\s+(.+)$/i);
            let user = am ? am[2].trim() : "";
            items.push({
                name: user ? "@" + user : "Clip " + m[1],
                cover: "https://media.redgifs.com/" + m[1] + "-poster.jpg#referrerpolicy=no-referrer",
                link: clipLink(m[1], user),
                description: am ? am[1] : "",
                type: "short",
                host: BASE_URL
            });
        });
        return items.length ? items : null;
    } catch (e) { return null; }
}
