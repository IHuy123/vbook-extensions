// Shared library for 51cg1.com (51吃瓜网), type news.
// Site shape (verified 2026-12-18): article /archives/<id>/, category
// /category/<slug>/, tag /tag/<keyword>/, search /search/<keyword>/,
// pagination appends the page number to the path (/page/2/ on home,
// /category/<slug>/2/, /search/<keyword>/2/).
let BASE_URL = "https://51cg1.com";
try {
    if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/+$/, "");
} catch (error) {
}

// Move any incoming site URL (mirror/www/relative) onto BASE_URL, keeping path/query.
function normalizeUrl(url) {
    if (!url) return BASE_URL;
    url = String(url).trim();
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    return url.replace(/^https?:\/\/(?:www\.)?(?:51cg1\.com|cg51\.com|chigua\.com)/i, BASE_URL);
}

// Absolute URL for covers/media: keep foreign CDNs as they are.
function absoluteUrl(url) {
    if (!url) return "";
    url = String(url).trim();
    if (!url || url.indexOf("data:") === 0 || url.indexOf("blob:") === 0) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    if (/^https?:\/\//i.test(url)) return url;
    return BASE_URL + "/" + url;
}

function cleanText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
}

function decodeEntities(text) {
    text = String(text || "");
    text = text.replace(/&#(\d+);/g, function (m, code) {
        return String.fromCharCode(parseInt(code, 10));
    });
    text = text.replace(/&#x([0-9a-fA-F]+);/g, function (m, code) {
        return String.fromCharCode(parseInt(code, 16));
    });
    return text
        .replace(/&nbsp;/gi, " ")
        .replace(/&quot;/gi, "\"")
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&amp;/gi, "&");
}

function stripTags(html) {
    return cleanText(decodeEntities(String(html || "").replace(/<[^>]*>/g, " ")));
}

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Article id from /archives/<id>/, "" when the URL is not an article.
function articleId(url) {
    let m = String(url || "").match(/\/archives\/(\d+)/);
    return m ? m[1] : "";
}

function articleLink(id) {
    return BASE_URL + "/archives/" + id + "/";
}

function isBadCover(url) {
    let u = String(url || "").toLowerCase();
    return !u
        || u.indexOf("data:") === 0
        || u.indexOf("placeholder") !== -1
        || u.indexOf("blank.") !== -1
        || u.indexOf("loading") !== -1
        || u.indexOf("download.png") !== -1
        || u.indexOf("/usr/themes/") !== -1
        || u.indexOf("/usr/plugins/") !== -1
        || u.indexOf("logo") !== -1
        || u.indexOf("avatar") !== -1
        || u.indexOf(".svg") !== -1;
}

// Cover from an <img> element, honouring lazy-load attributes.
function coverFromImg(img) {
    if (!img) return "";
    let attrs = ["x-image-loader-url", "z-image-loader-url", "data-src", "data-original", "data-lazy-src", "data-echo", "src"];
    for (let i = 0; i < attrs.length; i++) {
        let v = absoluteUrl(img.attr(attrs[i]));
        if (v && !isBadCover(v)) return v;
    }
    let srcset = String(img.attr("srcset") || img.attr("data-srcset") || "");
    if (srcset) {
        let first = absoluteUrl(srcset.split(",")[0].trim().split(/\s+/)[0]);
        if (first && !isBadCover(first)) return first;
    }
    return "";
}

// List-card cover: background loader div (x/z-bg-loader-url) or an <img>.
function coverFromCard(el) {
    if (!el) return "";
    let bg = el.select("[x-bg-loader-url], [z-bg-loader-url]").first();
    let attrs = ["x-bg-loader-url", "z-bg-loader-url"];
    for (let i = 0; i < attrs.length; i++) {
        let v = absoluteUrl(bg.attr(attrs[i]));
        if (v && !isBadCover(v)) return v;
    }
    return coverFromImg(el.select("img").first());
}

function findDate(text) {
    let m = String(text || "").match(/\d{4}年\d{1,2}月\d{1,2}日|\d{4}-\d{1,2}-\d{1,2}/);
    return m ? m[0] : "";
}

function plausibleTitle(text) {
    text = cleanText(text);
    if (text.length < 4 || text.length > 220) return "";
    if (/^\d{4}年\d{1,2}月\d{1,2}日$/.test(text)) return "";
    if (/^(查看更多|更多|下一页|上一页|首页|阅读全文|详情)$/.test(text)) return "";
    return text;
}

// Parse a list page into news items. Prefers <article> cards; falls back to
// aggregating every /archives/<id>/ anchor (thumbnail link + title link).
function parseListItems(doc) {
    let items = [];
    let seen = {};

    let cards = doc.select("article");
    if (cards.size() >= 3) {
        cards.forEach(function (el) {
            let linkEl = el.select("a[href*='/archives/']").first();
            let id = articleId(linkEl.attr("href"));
            if (!id || seen[id]) return;
            let img = el.select("img").first();
            let name = plausibleTitle(el.select("h1, h2, h3, h4").first().text())
                || plausibleTitle(linkEl.attr("title"))
                || plausibleTitle(img.attr("alt"))
                || plausibleTitle(linkEl.text());
            if (!name) return;
            seen[id] = true;
            let desc = cleanText(el.select("p").first().text());
            if (desc.length < 12 || desc === name) desc = "";
            if (desc.length > 200) desc = desc.substring(0, 200);
            let cover = coverFromCard(el);
            items.push({
                name: name,
                cover: cover ? cover + "#script=image.js" : "",
                link: articleLink(id),
                description: desc,
                author: cleanText(el.select("a[href*='/author/']").first().text()),
                time: cleanText(el.select("time").first().text()) || findDate(el.text()),
                tag: cleanText(el.select("a[href*='/category/']").first().text())
            });
        });
        if (items.length >= 3) return items;
        items = [];
        seen = {};
    }

    let byId = {};
    let order = [];
    doc.select("a[href*='/archives/']").forEach(function (a) {
        let id = articleId(a.attr("href"));
        if (!id) return;
        if (!byId[id]) {
            byId[id] = { name: "", cover: "", link: articleLink(id), description: "", author: "", time: "", tag: "" };
            order.push(id);
        }
        let item = byId[id];
        let img = a.select("img").first();
        if (!item.cover) {
            let cover = coverFromCard(el);
            if (cover) item.cover = cover + "#script=image.js";
        }
        let candidates = [
            a.select("h1, h2, h3, h4").first().text(),
            a.attr("title"),
            img.attr("alt"),
            a.text()
        ];
        for (let i = 0; i < candidates.length; i++) {
            let t = plausibleTitle(candidates[i]);
            if (t) t = cleanText(t.replace(/\d{4}年\d{1,2}月\d{1,2}日/g, " "));
            if (t && t.length > item.name.length) item.name = t;
        }
        if (!item.time) item.time = findDate(a.text());
    });
    for (let i = 0; i < order.length; i++) {
        let item = byId[order[i]];
        if (!item.name) item.name = "Bài viết " + order[i];
        items.push(item);
    }
    return items;
}

// True when the page links to the given next page number.
function hasNextPage(doc, nextPage) {
    let found = false;
    doc.select("a[href]").forEach(function (a) {
        if (found) return;
        let href = String(a.attr("href") || "");
        let text = cleanText(a.text());
        if (href.indexOf("/page/" + nextPage) !== -1) found = true;
        else if (new RegExp("/" + nextPage + "/?(?:\\?|$)").test(href) && /category|search|tag/.test(href)) found = true;
        else if ((text === "下一页" || text === "»" || text === ">") && href && href.charAt(0) !== "#") found = true;
    });
    return found;
}

// Video stream URLs hiding in page HTML / player config scripts.
// The site player is a JS player around a <video> tag; the real m3u8/mp4
// URL sits in the markup or an inline script, not in a plain src attribute.
function extractMediaUrls(text) {
    let s = String(text || "")
        .replace(/\\\//g, "/")
        .replace(/\\u0026/gi, "&")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, "\"");
    let urls = [];
    let seen = {};
    function add(u) {
        u = absoluteUrl(String(u || "").replace(/["'<>\\]+$/, ""));
        if (!u || seen[u]) return;
        if (/\.(?:jpg|jpeg|png|gif|webp|css|js|svg)(?:\?|$)/i.test(u)) return;
        seen[u] = true;
        urls.push(u);
    }
    // DPlayer config: "video":{"url":"https://…m3u8?…"} is the main stream;
    // a second "video_h265" URL in the same config is the same video.
    let cfg = s.match(/"video"\s*:\s*\{\s*"url"\s*:\s*"([^"]+)"/);
    if (cfg) {
        let main = absoluteUrl(cfg[1]);
        if (main) return [main];
    }
    let m;
    let re = /(?:https?:)?\/\/[^\s"'<>\\)]+?\.(?:m3u8|mp4|webm|mov)(?:\?[^\s"'<>\\)]*)?/gi;
    while ((m = re.exec(s)) !== null) add(m[0]);
    let re2 = /(?:video_url|play_url|playUrl|videoUrl|m3u8_url|stream_url|source_url|file|url)\s*[:=]\s*["']((?:https?:)?\/\/[^"']+)["']/gi;
    while ((m = re2.exec(s)) !== null) {
        if (/m3u8|mp4|video|stream|play/i.test(m[1])) add(m[1]);
    }
    // Base64-hidden stream URL (some players store it encoded in data-*).
    if (urls.length === 0 && typeof CryptoJS !== "undefined") {
        let re3 = /[A-Za-z0-9+\/_-]{40,}={0,2}/g;
        let tried = 0;
        while ((m = re3.exec(s)) !== null && tried < 60) {
            tried++;
            try {
                let b64 = m[0].replace(/-/g, "+").replace(/_/g, "/");
                while (b64.length % 4) b64 += "=";
                let decoded = CryptoJS.enc.Base64.parse(b64).toString(CryptoJS.enc.Utf8);
                if (/^https?:\/\//.test(decoded) && /m3u8|mp4|video|stream/i.test(decoded)) add(decoded);
            } catch (error) {
            }
            if (urls.length > 0) break;
        }
    }
    let hls = urls.filter(function (u) { return /\.m3u8(?:\?|$)/i.test(u); });
    let picked = hls.length > 0 ? hls : urls;
    // Drop the H265 variant (/m3m/…-h.m3u8) when a normal stream exists.
    let normal = picked.filter(function (u) { return !/\/m3m\//i.test(u) && !/-h\.m3u8/i.test(u); });
    if (normal.length > 0) picked = normal;
    return picked.slice(0, 2);
}

function videoHtml(urls, poster) {
    let html = "";
    for (let i = 0; i < urls.length; i++) {
        html += "<p><video controls preload=\"auto\" playsinline webkit-playsinline src=\"" + escapeHtml(urls[i]) + "\""
            + " poster=\"" + escapeHtml(poster || "__51CG1_POSTER__") + "\""
            + "></video></p>";
    }
    return html;
}

// Clean article body HTML for the reader: lazy images, protocol-relative
// URLs, scripts/styles, unsupported iframes -> link, related-post banners out.
function fixContentHtml(html) {
    let s = String(html || "");
    s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
    s = s.replace(/<style[\s\S]*?<\/style>/gi, "");
    s = s.replace(/<noscript[\s\S]*?<\/noscript>/gi, "");
    s = s.replace(/<a[^>]+href=["'][^"']*\/archives\/\d+[^"']*["'][^>]*>\s*<img[^>]+download\.jpg[^>]*>\s*<\/a>/gi, "");
    s = s.replace(/<iframe[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe>/gi, function (m, src) {
        let u = absoluteUrl(decodeEntities(src));
        return u ? "<p><a href=\"" + escapeHtml(u) + "\">▶ Mở video / nội dung nhúng</a></p>" : "";
    });
    s = s.replace(/<img[^>]*>/gi, function (tag) {
        function attr(name) {
            let mm = tag.match(new RegExp(name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i"));
            return mm ? mm[1] : "";
        }
        let src = absoluteUrl(decodeEntities(
            attr("data-src") || attr("data-original") || attr("data-lazy-src") || attr("data-echo") || attr("src")
        ));
        if (!src || isBadCover(src)) return "";
        let alt = escapeHtml(decodeEntities(attr("alt")));
        return "<p><img src=\"" + escapeHtml(src) + "\" alt=\"" + alt + "\"></p>";
    });
    s = s.replace(/href=["'](\/\/[^"']+)["']/gi, "href=\"https:$1\"");
    s = s.replace(/href=["'](\/[^"']*)["']/gi, "href=\"" + BASE_URL + "$1\"");
    return s;
}

// --- Article body extraction (v2) ---
// Verified article template (2026-12-18, /archives/289101/ and another post):
//   h1, meta (author/date/categories), breadcrumb, "latest address" block,
//   first paragraph, body images, h2, paragraph, body images, h2, paragraph,
//   VIDEO player, [download link], h2 Q&A, Q1/A1, Q2/A2,
//   then keywords line, action buttons, hot categories, prev/next,
//   copyright, tags, related posts, announcement/share, comments.
// So: start at the first substantial paragraph, keep paragraphs/headings/
// images/video in their original order, stop at the keywords line and the
// other end-of-article blocks. Everything before/after is site furniture.

function tagAttr(tag, name) {
    let m = String(tag || "").match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i"));
    return m ? decodeEntities(m[1]) : "";
}

// Real image URL from an <img> tag: lazy-load attrs, srcset, background-image.
function imageUrlFromTag(tag) {
    let loader = String(tag || "").match(/[\w-]*image-loader-url\s*=\s*"([^"]+)"/i);
    if (loader) {
        let u = absoluteUrl(decodeEntities(loader[1]));
        if (u) return u;
    }
    let names = ["data-src", "data-original", "data-lazy-src", "data-echo", "data-url", "src"];
    for (let i = 0; i < names.length; i++) {
        let v = absoluteUrl(tagAttr(tag, names[i]));
        if (v) return v;
    }
    let srcset = tagAttr(tag, "srcset") || tagAttr(tag, "data-srcset");
    if (srcset) {
        let first = absoluteUrl(srcset.split(",")[0].trim().split(/\s+/)[0]);
        if (first) return first;
    }
    let style = tagAttr(tag, "style");
    let bg = style.match(/url\(["']?([^"')]+)["']?\)/i);
    if (bg) return absoluteUrl(bg[1]);
    return "";
}

function isBadBodyImage(url, alt) {
    let u = String(url || "").toLowerCase();
    let a = String(alt || "");
    return !u
        || u.indexOf("placeholder") !== -1
        || u.indexOf("blank.") !== -1
        || u.indexOf("download.png") !== -1
        || u.indexOf("/usr/themes/") !== -1
        || u.indexOf("/usr/plugins/") !== -1
        || u.indexOf("logo") !== -1
        || u.indexOf("qrcode") !== -1
        || u.indexOf("share") !== -1
        || a.indexOf("二维码") !== -1;
}

function isJunkText(text) {
    // Site furniture blocks, matched on short blocks / headings only by caller.
    return /51吃瓜最新地址|最新地址|官方QQ|QQ群|热门吃瓜|重磅热瓜|热门新闻|相关文章|上一篇|下一篇|添加新评论|发布评论|官方公告|使用提示|去求瓜|下载APP|APP下载|扫码下载/.test(text)
        || /^首页\s*[>»]/.test(text)
        || /^关键词\s*[:：]/.test(text);
}

function isEndMarker(text) {
    return /^关键词\s*[:：]/.test(text)
        || /热门吃瓜|重磅热瓜|热门新闻|相关文章|上一篇|下一篇|添加新评论|官方公告|使用提示/.test(text);
}

// Returns { content, imageCount, firstImage, videoPlaced, blockCount }.
function extractArticleContent(html, mediaUrls) {
    let s = String(html || "");
    s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
    s = s.replace(/<style[\s\S]*?<\/style>/gi, "");
    s = s.replace(/<noscript[\s\S]*?<\/noscript>/gi, "");
    s = s.replace(/<form[\s\S]*?<\/form>/gi, "");
    // Site player -> placeholder at its exact position; other videos out.
    let videoSeen = false;
    s = s.replace(/<video[\s\S]*?<\/video>/gi, function () {
        if (videoSeen) return "";
        videoSeen = true;
        return "<!--VIDEO-->";
    });

    let blocks = [];       // {kind: p|h|img|video, html, text}
    let seenImages = {};
    let imageCount = 0;
    let firstImage = "";
    let started = false;
    let ended = false;

    function pushImage(tag) {
        if (!started || ended) return;
        let src = imageUrlFromTag(tag);
        let alt = tagAttr(tag, "alt");
        if (alt === "download.jpg") alt = "";
        if (isBadBodyImage(src, alt) || seenImages[src]) return;
        seenImages[src] = true;
        imageCount++;
        if (!firstImage) firstImage = src;
        blocks.push({ kind: "img", html: "<p><img src=\"" + escapeHtml(src + "#referrerpolicy=no-referrer&script=image.js") + "\" referrerpolicy=\"no-referrer\" alt=\"" + escapeHtml(alt) + "\"></p>", text: "" });
    }

    function pushTextBlock(kind, innerHtml) {
        let withBreaks = String(innerHtml || "").replace(/<br\s*\/?>/gi, "\n");
        let text = stripTags(withBreaks.replace(/\n/g, " "));
        if (!text) return;
        if (started && isEndMarker(text) && (kind === "h" || text.length < 120)) { ended = true; return; }
        if (ended) return;
        if (!started) {
            // Start at the first real body paragraph: substantial, not meta
            // (author/date/categories), breadcrumb or the address block.
            if (kind !== "p" && kind !== "q") return;
            if (text.length < 15) return;
            if (isJunkText(text)) return;
            if (findDate(text) && text.length < 80) return;
            if (/^首页/.test(text)) return;
            started = true;
        } else {
            if (isJunkText(text) && text.length < 120) return;
            // Download/share/app promo lines between body blocks.
            if (text.length < 80 && /(下载视频|视频下载|点击下载|分享给|下载.*APP|APP.*下载)/.test(text)) return;
            if (kind === "p" && text.length < 2) return;
        }
        let lines = withBreaks.split("\n").map(function (line) { return stripTags(line); })
            .filter(function (line) { return line.length > 0; });
        let safe = lines.map(function (line) { return escapeHtml(line); }).join("<br>");
        if (kind === "h") blocks.push({ kind: "h", html: "<h2>" + safe + "</h2>", text: text });
        else if (kind === "q") blocks.push({ kind: "q", html: "<blockquote><p>" + safe + "</p></blockquote>", text: text });
        else blocks.push({ kind: "p", html: "<p>" + safe + "</p>", text: text });
    }

    let tokenRe = /<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>|<p[^>]*>([\s\S]*?)<\/p>|<blockquote[^>]*>([\s\S]*?)<\/blockquote>|<li[^>]*>([\s\S]*?)<\/li>|<img[^>]*>|<!--VIDEO-->/gi;
    let m;
    while ((m = tokenRe.exec(s)) !== null && !ended) {
        let token = m[0];
        if (token === "<!--VIDEO-->") {
            if (started) blocks.push({ kind: "video", html: "<!--VIDEO-->", text: "" });
        } else if (/^<img/i.test(token)) {
            pushImage(token);
        } else if (/^<h[2-4]/i.test(token)) {
            pushTextBlock("h", m[1]);
        } else {
            let isQuote = /^<blockquote/i.test(token);
            let inner = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
            inner = String(inner || "");
            // "👉点我查看详情帖 …" links to another article: keep clickable.
            let detailLinks = [];
            let linkRe = /<a[^>]+href=["']([^"']*\/archives\/\d+\/?)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let lm;
            while ((lm = linkRe.exec(inner)) !== null) {
                let linkText = stripTags(lm[2]);
                if (linkText.length >= 4) detailLinks.push({ href: normalizeUrl(lm[1]), text: linkText });
            }
            let imgTags = inner.match(/<img[^>]*>/gi) || [];
            let textOnly = stripTags(inner.replace(/<a[^>]*>[\s\S]*?<\/a>/gi, " "));
            function pushDetailLinks() {
                if (!started || ended) return;
                for (let i = 0; i < detailLinks.length; i++) {
                    blocks.push({
                        kind: "link",
                        html: "<p><a href=\"" + escapeHtml(detailLinks[i].href) + "\">"
                            + escapeHtml(detailLinks[i].text) + "</a></p>",
                        text: detailLinks[i].text
                    });
                }
            }
            if ((imgTags.length > 0 || detailLinks.length > 0) && textOnly.length < 15) {
                for (let i = 0; i < imgTags.length; i++) pushImage(imgTags[i]);
                pushDetailLinks();
                if (textOnly) pushTextBlock(isQuote ? "q" : "p", inner.replace(/<img[^>]*>/gi, "").replace(/<a[^>]*>[\s\S]*?<\/a>/gi, " "));
            } else {
                pushTextBlock(isQuote ? "q" : "p", inner);
                for (let i = 0; i < imgTags.length; i++) pushImage(imgTags[i]);
                pushDetailLinks();
            }
        }
    }

    // Video placement: at the player placeholder; if the raw page had no
    // <video> tag, right before the Q&A heading / first Q, else at the end.
    let videoPlaced = false;
    let out = [];
    for (let i = 0; i < blocks.length; i++) {
        if (blocks[i].kind === "video") {
            if (mediaUrls && mediaUrls.length > 0 && !videoPlaced) {
                out.push(videoHtml(mediaUrls, ""));
                videoPlaced = true;
            }
        } else {
            if (mediaUrls && mediaUrls.length > 0 && !videoPlaced
                && ((blocks[i].kind === "h" && /常见问题|问答|Q&A/i.test(blocks[i].text))
                    || /^Q\s*1\s*[:：]/i.test(blocks[i].text))) {
                out.push(videoHtml(mediaUrls, ""));
                videoPlaced = true;
            }
            out.push(blocks[i].html);
        }
    }
    if (mediaUrls && mediaUrls.length > 0 && !videoPlaced && blocks.length > 0) {
        out.push(videoHtml(mediaUrls, ""));
        videoPlaced = true;
    }

    return {
        content: out.join("\n"),
        images: Object.keys(seenImages),
        imageCount: imageCount,
        firstImage: firstImage,
        videoPlaced: videoPlaced,
        blockCount: blocks.length
    };
}

// Embed body images as base64 data URIs. The pic CDN rejects the app's
// native image loader (grey placeholder), and the site itself loads images
// via JS fetch -> blob; doing the fetch here and inlining the bytes is the
// reliable equivalent. Images that fail or exceed the size budget keep
// their URL + #script=image.js fallback.
let EMBEDDED_POSTER = "";
function embedImages(content, images, referer) {
    let budget = 10000000; // total base64 chars across the article
    let embedded = 0;
    EMBEDDED_POSTER = "";
    for (let i = 0; i < images.length; i++) {
        let src = images[i];
        if (budget <= 0) break;
        try {
            let response = fetchImage(src, referer);
            if (!response || !response.ok) {
                continue;
            }
            let base64 = decryptImageBase64(response.base64());
            if (!base64 || base64.length > 3000000 || base64.length > budget) {
                continue;
            }
            let type = String(response.header("content-type") || "").split(";")[0].trim();
            if (!/^image\//.test(type)) {
                type = /\.png(?:\?|$)/i.test(src) ? "image/png"
                    : /\.webp(?:\?|$)/i.test(src) ? "image/webp"
                    : /\.gif(?:\?|$)/i.test(src) ? "image/gif" : "image/jpeg";
            }
            let needle = escapeHtml(src + "#referrerpolicy=no-referrer&script=image.js");
            if (content.indexOf(needle) === -1) continue;
            let dataUri = "data:" + type + ";base64," + base64;
            if (!EMBEDDED_POSTER) EMBEDDED_POSTER = dataUri;
            content = content.split(needle).join(dataUri);
            budget -= base64.length;
            embedded++;
        } catch (error) {
        }
    }
    return content;
}

// Fetch an image the way the site's JS loader does: the page declares
// referrer=same-origin, so cross-origin image requests carry no Referer.
// Try that first, then with the article and site Referer as fallbacks.
function fetchImage(src, referer) {
    let attempts = [
        { timeout: 20000 },
        { headers: { "Referer": referer }, timeout: 20000 },
        { headers: { "Referer": BASE_URL + "/" }, timeout: 20000 }
    ];
    let last = null;
    for (let i = 0; i < attempts.length; i++) {
        try {
            let response = fetch(src, attempts[i]);
            if (response.ok) return response;
            last = response;
        } catch (error) {
        }
    }
    return last;
}

// Site images are AES-CBC encrypted (binary/octet-stream, not JPEG bytes);
// the site's image loader decrypts them in JS before display. Key/IV are
// the loader's fixed values. Requires load('crypto.js') before use.
function decryptImageBase64(base64) {
    let decrypted = CryptoJS.AES.decrypt(base64,
        CryptoJS.enc.Utf8.parse("f5d965df75336270"),
        { iv: CryptoJS.enc.Utf8.parse("97b60394abc2fbe1"),
          mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
    return decrypted.toString(CryptoJS.enc.Base64);
}
