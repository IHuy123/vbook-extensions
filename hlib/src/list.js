load('config.js');
function execute(input, page) {
    return listResponse(input || "/n", page || "1");
}
