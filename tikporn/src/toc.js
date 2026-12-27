load('config.js');

function execute(url) {
    return Response.success([
        { name: "Xem clip", url: url, description: "", lock: false, pay: false }
    ]);
}
