load('config.js');

// Chip on the detail page: tapping it opens this list script, which toggles
// following the author by clicking the site's own 关注/取消关注 button inside
// the headless browser (needs a logged-in hlib.cc session in vBook). The
// nonce makes re-running the same chip (pull-to-refresh) a no-op instead of
// toggling back; reopening the detail page mints a fresh nonce.
let NONCE_KEY = "hlib_follow_nonce";

let FIND_BUTTON_JS =
    "(function(){" +
    "var els=document.querySelectorAll('button,a');" +
    "for(var i=0;i<els.length;i++){" +
    "var t=(els[i].textContent||'').replace(/\\s+/g,' ').trim();" +
    "if(t==='关注'||t==='取消关注')return t;" +
    "}" +
    "return '';" +
    "})()";

let CLICK_BUTTON_JS =
    "(function(){" +
    "var els=document.querySelectorAll('button,a');" +
    "for(var i=0;i<els.length;i++){" +
    "var t=(els[i].textContent||'').replace(/\\s+/g,' ').trim();" +
    "if(t==='关注'||t==='取消关注'){els[i].click();return t;}" +
    "}" +
    "return '';" +
    "})()";

function buttonLabel(browser) {
    try {
        return cleanText(browser.callJs(FIND_BUTTON_JS, 5000).text());
    } catch (error) {
        return "";
    }
}

function toggleFollow(authorId) {
    let browser;
    try {
        browser = Engine.newBrowser();
    } catch (error) {
        return { error: "Không mở được trình duyệt ẩn của vBook." };
    }
    try {
        browser.launch(BASE_URL + "/u/" + authorId, 20000);
        let before = buttonLabel(browser);
        if (!before) {
            return {
                error: "Không thấy nút theo dõi. Hãy mở hlib.cc trong trình duyệt của vBook, tắt chế độ máy tính (Desktop Mode), đăng nhập rồi thử lại."
            };
        }
        let clicked = "";
        try {
            clicked = cleanText(browser.callJs(CLICK_BUTTON_JS, 5000).text());
        } catch (error) {
        }
        if (!clicked) return { error: "Không bấm được nút theo dõi trên hlib.cc." };
        browser.html(2500);
        let after = buttonLabel(browser);
        if (after === before) {
            return {
                error: "Đã bấm nhưng trạng thái không đổi. Có thể phiên đăng nhập đã hết hạn, hãy đăng nhập lại trong trình duyệt của vBook (tắt chế độ máy tính - Desktop Mode)."
            };
        }
        return { following: after === "取消关注" };
    } catch (error) {
        return { error: "Lỗi khi theo dõi tác giả: " + error };
    } finally {
        try { browser.close(); } catch (error) { }
    }
}

function execute(input, page) {
    let info = {};
    try {
        info = JSON.parse(String(input || "{}")) || {};
    } catch (error) {
        info = {};
    }
    let authorId = info.authorId ? String(info.authorId) : "";
    if (!authorId) return Response.error("Thiếu thông tin tác giả.");
    let authorName = info.authorName ? String(info.authorName) : "tác giả";

    let nonce = String(info.n || "");
    let message = "";
    let last = "";
    try {
        last = String(localStorage.getItem(NONCE_KEY) || "");
    } catch (error) {
        last = "";
    }

    if (nonce !== "" && last.indexOf(nonce + "|") === 0) {
        message = last.substring(nonce.length + 1);
    } else {
        let result = toggleFollow(authorId);
        if (result.error) return Response.error(result.error);
        message = result.following
            ? "★ Đã theo dõi " + authorName + ". Truyện mới của tác giả sẽ hiện ở tab Theo dõi."
            : "☆ Đã bỏ theo dõi " + authorName + ".";
        if (nonce !== "") {
            try {
                localStorage.setItem(NONCE_KEY, nonce + "|" + message);
            } catch (error) {
            }
        }
    }

    // A genre chip always opens a list screen; returning an empty error
    // stays on the detail page without showing a list or a notification.
    return Response.error("");
}
