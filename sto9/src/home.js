// Home tabs: reviews + ranking boards. Genre list lives in genre.js.
function execute() {
    return Response.success([
        { title: "人氣榜", input: "/novels/weekvisit_0_0_1.html", script: "list.js" },
        { title: "推薦榜", input: "/novels/allvote_0_0_1.html", script: "list.js" },
        { title: "新書榜", input: "/novels/newhot_0_0_1.html", script: "list.js" },
        { title: "最近更新", input: "/novels/class/0_1.html", script: "list.js" },
        { title: "書評", input: "/reviews/all", script: "reviews.js" }
    ]);
}