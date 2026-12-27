load('config.js');

function execute(url) {
    let m = String(url).match(/\/clip\/([A-Za-z0-9]+)/);
    if (!m) return Response.error("Link clip không hợp lệ");
    let id = m[1];
    let u = String(url).match(/[?&]u=([^&#]+)/);
    let user = "";
    if (u) { try { user = decodeURIComponent(u[1]); } catch (e) { user = u[1]; } }
    let meta = loadMeta(id) || {};
    if (!user && meta.user) user = meta.user;

    let genres = [];
    if (user) genres.push({ title: "@" + user, input: "user:" + user, script: "list.js" });
    (meta.niches || []).forEach(function (slug) {
        genres.push({ title: nicheName(slug), input: "niche:" + slug, script: "list.js" });
    });
    (meta.tags || []).slice(0, 5).forEach(function (t) {
        genres.push({ title: t, input: t, script: "search.js" });
    });

    let lines = [];
    if (user) {
        let channel = "Kênh: @" + user + (meta.verified ? " ✓" : "");
        try {
            let r = httpGet(BASE_URL + "/api/proxy?slug=" + encodeURIComponent(user));
            if (r.ok) {
                let cd = r.json();
                if (cd && cd.stats) {
                    let st = cd.stats;
                    if (st.followers) channel += " · " + shortNum(st.followers) + " người theo dõi";
                    if (st.publishedGifs) channel += " · " + st.publishedGifs + " clip";
                    if (st.views) channel += " · " + shortNum(st.views) + " lượt xem kênh";
                }
            }
        } catch (e) {}
        lines.push(channel);
    }
    if (meta.desc) lines.push(meta.desc);
    if (meta.hasAudio) lines.push("Có tiếng");
    if (meta.duration) lines.push("Thời lượng: " + fmtDur(meta.duration));
    if (meta.views) lines.push("Lượt xem: " + shortNum(meta.views));
    if (meta.likes) lines.push("Lượt thích: " + shortNum(meta.likes));
    if (meta.width && meta.height) lines.push("Độ phân giải: " + meta.width + "×" + meta.height);
    if (meta.createDate) {
        let dt = new Date(meta.createDate * 1000);
        lines.push("Ngày đăng: " + dt.getDate() + "/" + (dt.getMonth() + 1) + "/" + dt.getFullYear());
    }
    if (meta.tags && meta.tags.length) lines.push("Tag: " + meta.tags.join(", "));

    return Response.success({
        name: user ? "@" + user : "Clip " + id,
        cover: (meta.poster || ("https://media.redgifs.com/" + id + "-poster.jpg")) + "#referrerpolicy=no-referrer",
        description: (meta.tags || []).slice(0, 4).join(", "),
        detail: lines.join("<br>"),
        url: clipLink(id, user),
        type: "video",
        format: "short",
        ongoing: false,
        nsfw: true,
        locale: "en_US",
        genres: genres,
        host: BASE_URL
    });
}
