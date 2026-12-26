load('config.js');
function execute() {
    return Response.success([
        { title: "Mới nhất", input: listUrl(CATS_BOTH), script: "search.js" },
        { title: "Top hôm qua", input: "15", script: "toplist.js" },
        { title: "Top tháng qua", input: "13", script: "toplist.js" },
        { title: "Rating ≥ 4 sao", input: listUrl(CATS_BOTH, CHINESE, "&advsearch=1&f_sname=on&f_stags=on&f_sr=on&f_srdd=4"), script: "search.js" }
    ]);
}
