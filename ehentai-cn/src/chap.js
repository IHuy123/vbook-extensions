load('config.js');
// url = gallery thumbnail page (…/g/<gid>/<token>/?p=N), up to 20 manga pages.
// First page is fetched as HTML to get showkey; the rest go through the
// showpage API (lighter than fetching each /s/ page). Falls back to
// fetching /s/ pages directly if the API fails.
function execute(url) {
    url = normalizeUrl(url);
    let cacheKey = "ehchap_" + url;
    try {
        let cached = JSON.parse(cacheStorage.getItem(cacheKey) || "null");
        if (cached && cached.imgs && cached.imgs.length > 0 &&
            new Date().getTime() - cached.t < 6 * 3600 * 1000) {
            return Response.success(wrapImages(cached.imgs));
        }
    } catch (error) {
    }
    let response = fetch(url, { timeout: 30000, headers: NW_HEADERS });
    if (!response.ok) return Response.error("HTTP " + response.status + " - thử lại sau");
    let doc = response.html();
    let pages = [];
    doc.select("#gdt a").forEach(function (el) {
        let href = el.attr("href") || "";
        let m = href.match(/\/s\/([a-z0-9]+)\/(\d+)-(\d+)/);
        if (m) pages.push({ imgkey: m[1], gid: m[2], page: parseInt(m[3], 10), href: absUrl(href) });
    });
    if (pages.length === 0) {
        return Response.error("Không thấy trang truyện, link có thể đã hết hạn - mở lại từ danh sách");
    }
    let images = [];
    let showkey = "";
    for (let i = 0; i < pages.length; i++) {
        let p = pages[i];
        let img = "";
        if (i > 0 && showkey) {
            img = showpageImage(p, showkey);
        }
        if (!img) {
            let r = fetch(p.href, { timeout: 30000 });
            if (r.ok) {
                let html = r.text();
                let sm = html.match(/var showkey\s*=\s*"([a-z0-9]+)"/);
                if (sm) showkey = sm[1];
                let im = html.match(/<img[^>]*id="img"[^>]*src="([^"]+)"/);
                if (!im) im = html.match(/<img[^>]*src="([^"]+)"[^>]*id="img"/);
                if (im) img = im[1];
            }
        }
        if (img) images.push(absUrl(img));
    }
    if (images.length === 0) {
        return Response.error("Không tải được ảnh, thử lại sau");
    }
    try {
        cacheStorage.setItem(cacheKey, JSON.stringify({ t: new Date().getTime(), imgs: images }));
    } catch (error) {
    }
    return Response.success(wrapImages(images));
}

function showpageImage(p, showkey) {
    try {
        let r = fetch("https://api.e-hentai.org/api.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                method: "showpage",
                gid: parseInt(p.gid, 10),
                page: p.page,
                imgkey: p.imgkey,
                showkey: showkey
            }),
            timeout: 30000
        });
        if (!r.ok) return "";
        let j = r.json();
        let i3 = j && j.i3 ? String(j.i3) : "";
        let m = i3.match(/<img[^>]*id="img"[^>]*src="([^"]+)"/);
        if (!m) m = i3.match(/src="([^"]*hath\.network[^"]*)"/);
        return m ? m[1] : "";
    } catch (error) {
        return "";
    }
}

function wrapImages(imgs) {
    let out = [];
    for (let i = 0; i < imgs.length; i++) {
        out.push({ link: imgs[i], referrerpolicy: "no-referrer", script: "image.js" });
    }
    return out;
}
