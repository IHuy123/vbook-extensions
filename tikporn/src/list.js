load('config.js');

function execute(input, page) {
    input = String(input || "mix");
    let kind = "mix", value = "";
    let i = input.indexOf(":");
    if (i > 0) { kind = input.substring(0, i); value = input.substring(i + 1); }
    let r = listClips(kind, value, page);
    if (r && r.items.length) return Response.success(r.items, r.next);
    if (!page || String(page) === "1") {
        let path = kind === "niche" ? "/niche/" + value : (kind === "user" ? "/creator/" + value : "/");
        let fb = htmlFallback(path);
        if (fb) return Response.success(fb, "");
    }
    if (r) return Response.success(r.items, r.next);
    return Response.error("Không tải được dữ liệu từ tikporn.co, thử lại sau ít phút");
}
