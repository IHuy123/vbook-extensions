load('crypto.js');
load('config.js');
// Fallback image loader: fetch the encrypted image bytes (no Referer first,
// like the site's own loader), AES-decrypt them, return bare base64.
function execute(url) {
    url = String(url || "").split("#")[0];
    if (!url) return null;
    let response = fetchImage(url, BASE_URL + "/");
    if (!response || !response.ok) return null;
    return decryptImageBase64(response.base64());
}
