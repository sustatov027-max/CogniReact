const formatMarker = "<!--cogni-article-->";
const allowedTags = new Set(["p", "div", "br", "b", "strong", "i", "em", "h2", "h3", "a", "img"]);
const ignoredTags = new Set(["script", "style", "template", "iframe", "object"]);
const imageSource = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const blockTags = new Set(["p", "div", "h2", "h3", "br"]);

export const MAX_ARTICLE_BODY_BYTES = 3 * 1024 * 1024;
export const articleBodyIsTooLarge = (value) => new Blob([value]).size > MAX_ARTICLE_BODY_BYTES;

export function articleLink(value) {
    try {
        const url = new URL(value);
        return ["https:", "http:"].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

function copyArticleNode(node, target) {
    if (node.nodeType === Node.TEXT_NODE) {
        target.append(document.createTextNode(node.textContent));
        return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || ignoredTags.has(node.localName)) return;
    if (node.hasAttribute("data-wiki-image-spacer") && !node.textContent.trim() && !node.querySelector("img")) return;

    const tag = node.localName;
    if (tag === "span") {
        let destination = target;
        for (const [enabled, name] of [
            [node.style.fontWeight === "bold" || Number(node.style.fontWeight) >= 700, "strong"],
            [node.style.fontStyle === "italic" || node.style.fontStyle === "oblique", "em"],
        ]) {
            if (enabled) {
                const element = document.createElement(name);
                destination.append(element);
                destination = element;
            }
        }
        node.childNodes.forEach(child => copyArticleNode(child, destination));
        return;
    }
    if (tag === "img" && !imageSource.test(node.getAttribute("src") ?? "")) return;
    const href = tag === "a" ? articleLink(node.getAttribute("href")) : null;
    if (!allowedTags.has(tag) || (tag === "a" && !href)) {
        node.childNodes.forEach(child => copyArticleNode(child, target));
        return;
    }

    const element = document.createElement(tag);
    if (href) {
        element.setAttribute("href", href);
        element.setAttribute("target", "_blank");
        element.setAttribute("rel", "noopener noreferrer");
    }
    if (tag === "img") {
        element.setAttribute("src", node.getAttribute("src"));
        element.setAttribute("alt", node.getAttribute("alt") || "Иллюстрация к статье");
    }
    node.childNodes.forEach(child => copyArticleNode(child, element));
    target.append(element);
}

function cleanArticleMarkup(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const clean = document.createElement("div");
    template.content.childNodes.forEach(node => copyArticleNode(node, clean));
    return clean;
}

export function articleBodyMarkup(value = "") {
    if (value.startsWith(formatMarker)) {
        return cleanArticleMarkup(value.slice(formatMarker.length)).innerHTML;
    }
    const plain = document.createElement("div");
    plain.textContent = value;
    return plain.innerHTML;
}

function readText(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.localName === "br") return "\n";

    let text = "";
    node.childNodes.forEach(child => {
        const isBlock = blockTags.has(child.localName) && child.localName !== "br";
        if (isBlock && text && !text.endsWith("\n")) text += "\n";
        text += readText(child);
        if (isBlock && !text.endsWith("\n")) text += "\n";
    });
    return text;
}

export function articleBodyText(value = "") {
    if (!value.startsWith(formatMarker)) return value;
    return readText(cleanArticleMarkup(value.slice(formatMarker.length))).trimEnd();
}

export function serializeArticleBody(html) {
    const clean = cleanArticleMarkup(html);
    if (!clean.querySelector("b, strong, i, em, h2, h3, a, img")) {
        return readText(clean).replace(/\n$/, "");
    }
    return formatMarker + clean.innerHTML;
}
