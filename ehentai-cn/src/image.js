// Fetch chapter image bytes through the extension: some hath.network nodes
// (nonstandard ports) fail in the app's image loader but load fine here.
function execute(link) {
    let r = fetch(link, { timeout: 30000 });
    if (!r.ok) return null;
    return r.base64();
}
