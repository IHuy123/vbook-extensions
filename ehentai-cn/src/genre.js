load('config.js');
function execute() {
    let adv = "&advsearch=1&f_sname=on&f_stags=on";
    return Response.success([
        { title: "Doujinshi tiếng Trung", input: listUrl("1021"), script: "search.js" },
        { title: "Manga tiếng Trung", input: listUrl("1019"), script: "search.js" },
        { title: "Misc tiếng Trung", input: listUrl("1022"), script: "search.js" },
        { title: "Rating ≥ 3 sao", input: listUrl(CATS_BOTH, CHINESE, adv + "&f_sr=on&f_srdd=3"), script: "search.js" },
        { title: "Ngắn ≤ 20 trang", input: listUrl(CATS_BOTH, CHINESE, adv + "&f_sp=on&f_spf=0&f_spt=20"), script: "search.js" },
        { title: "Dài ≥ 50 trang", input: listUrl(CATS_BOTH, CHINESE, adv + "&f_sp=on&f_spf=50&f_spt=10000"), script: "search.js" },
        { title: "Full color", input: listUrl(CATS_BOTH, CHINESE + " " + tagQuery("other", "full color")), script: "search.js" }
    ]);
}
