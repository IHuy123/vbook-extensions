load('config.js');

function execute(data) {
    let p;
    try { p = JSON.parse(String(data || "")); } catch (e) { return Response.error("Dữ liệu phát không hợp lệ"); }
    if (!p.url) return Response.error("Thiếu link video");
    let headers = { "User-Agent": UserAgent.chrome() };
    if (p.url.indexOf("media.tikporn.co") >= 0) {
        headers["Referer"] = BASE_URL + "/";
        headers["Origin"] = BASE_URL;
    } else {
        headers["Referer"] = "https://www.redgifs.com/";
    }
    return Response.success({ type: "native", data: p.url, mimeType: "video/mp4", headers: headers });
}
