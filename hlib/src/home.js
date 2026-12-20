function execute() {
    return Response.success([
        { title: "Mới nhất", input: "/n", script: "list.js" },
        { title: "Theo dõi", input: "/follow", script: "list.js" },
        { title: "日榜", input: "/rank?type=day", script: "list.js" },
        { title: "周榜", input: "/rank?type=week", script: "list.js" },
        { title: "月榜", input: "/rank?type=month", script: "list.js" },
        { title: "系列日榜", input: "/rank/s?type=day", script: "list.js" },
        { title: "系列周榜", input: "/rank/s?type=week", script: "list.js" },
        { title: "系列月榜", input: "/rank/s?type=month", script: "list.js" }
    ]);
}
