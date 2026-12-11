function execute() {
    return Response.success([
        { title: "中文", input: "中文", script: "homecontent.js" },
        { title: "排行榜 今日", input: "daily_r18", script: "ranking.js" },
        { title: "排行榜 本周", input: "weekly_r18", script: "ranking.js" },
        { title: "排行榜 AI 本周", input: "weekly_r18_ai", script: "ranking.js" },
        { title: "排行榜 男性向", input: "male_r18", script: "ranking.js" },
        { title: "关注的作品", input: "r18", script: "follow.js" },
        { title: "推荐作品", input: "r18", script: "discovery.js" }
    ]);
}
