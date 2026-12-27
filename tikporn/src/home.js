load('config.js');

function execute() {
    let tabs = [{ title: "Thịnh hành", input: "mix", script: "list.js" }];
    HOME_NICHES.forEach(function (slug) {
        tabs.push({ title: nicheName(slug), input: "niche:" + slug, script: "list.js" });
    });
    return Response.success(tabs);
}
