function execute() {
    return Response.success([
        { title: "Trang chủ", input: "", script: "explore.js", type: "explore" },
        { title: "Mới nhất", input: "/", script: "search.js" },
        { title: "今日吃瓜", input: "/category/wpcz/", script: "search.js" },
        { title: "AI短剧", input: "/category/cbdj/", script: "search.js" }
    ]);
}
