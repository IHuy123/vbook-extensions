load('config.js');
function execute(data) {
    return Response.success({
        type: "native",
        data: data,
        host: BASE_URL,
        headers: { "User-Agent": UserAgent.chrome(), "Referer": BASE_URL + "/" }
    });
}
