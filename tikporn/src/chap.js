load('config.js');

function execute(url) {
    let m = String(url).match(/\/clip\/([A-Za-z0-9]+)/);
    if (!m) return Response.error("Link clip không hợp lệ");
    let id = m[1];
    let meta = loadMeta(id) || {};
    let sd = meta.sd || ("https://media.redgifs.com/" + id + "-mobile.mp4");
    let hd = meta.hd || ("https://media.redgifs.com/" + id + ".mp4");
    let tracks = [
        { title: "SD (nhẹ, mượt)", data: JSON.stringify({ url: sd }) },
        { title: "HD (nét)", data: JSON.stringify({ url: hd }) },
        { title: "HD qua tikporn (dự phòng)", data: JSON.stringify({ url: MEDIA_PROXY + encodeURIComponent(hd) }) }
    ];
    if (QUALITY_PREF === "HD") tracks = [tracks[1], tracks[0], tracks[2]];
    return Response.success(tracks);
}
