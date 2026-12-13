import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { articleBodyIsTooLarge, articleBodyMarkup, articleLink, serializeArticleBody } from "./articleBody";

const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const maxImageBytes = 2 * 1024 * 1024;
const imageSpacerMarkup = '<p data-wiki-image-spacer><br></p>';
const tools = [
    { id: "bold", label: "Жирный", icon: <strong>B</strong> },
    { id: "italic", label: "Курсив", icon: <em>I</em> },
    { id: "heading", label: "Заголовок", icon: <strong>T</strong> },
    { id: "image", label: "Добавить изображение", icon: <svg viewBox="0 0 24 24"><path d="M14 4H4v16h16v-9M4 16l5-5 4 4 3-3 4 4m-3-9h6m-3-3v6" /></svg> },
    { id: "link", label: "Добавить ссылку", icon: <svg viewBox="0 0 24 24"><path d="M10 15H7a4 4 0 0 1 0-8h4m2 0h4a4 4 0 0 1 3.9 3.2M8 11h7m1 5h6m-3-3v6" /></svg> },
    { id: "clear", label: "Сбросить форматирование", icon: <svg viewBox="0 0 24 24"><path d="M8 5h12m-5 0-2 6m-2 4-2 5M3 3l18 18" /></svg> },
];

function rangeHasContent(range) {
    const fragment = range.cloneContents();
    return Boolean(fragment.textContent.trim() || fragment.querySelector("br, img"));
}

function prepareImageTextLines(editable) {
    const images = editable.querySelectorAll("img");
    if (!images.length) return;

    const before = document.createRange();
    before.selectNodeContents(editable);
    before.setEndBefore(images[0]);
    if (!rangeHasContent(before)) editable.insertAdjacentHTML("afterbegin", imageSpacerMarkup);

    const after = document.createRange();
    after.selectNodeContents(editable);
    after.setStartAfter(images[images.length - 1]);
    if (!rangeHasContent(after)) editable.insertAdjacentHTML("beforeend", imageSpacerMarkup);
}

export default function ArticleBodyEditor({ value, onChange, disabled }) {
    const editor = useRef(null);
    const fileInput = useRef(null);
    const linkInput = useRef(null);
    const lastValue = useRef(null);
    const selection = useRef(null);
    const [showLink, setShowLink] = useState(false);
    const [linkValue, setLinkValue] = useState("");
    const [error, setError] = useState("");

    useLayoutEffect(() => {
        if (lastValue.current === value) return;
        editor.current.innerHTML = articleBodyMarkup(value);
        prepareImageTextLines(editor.current);
        lastValue.current = value;
    }, [value]);

    useEffect(() => {
        if (showLink) linkInput.current?.focus();
    }, [showLink]);

    const saveSelection = () => {
        const current = window.getSelection();
        if (current.rangeCount && editor.current.contains(current.getRangeAt(0).commonAncestorContainer)) {
            selection.current = current.getRangeAt(0).cloneRange();
        }
    };

    const restoreSelection = () => {
        const editable = editor.current;
        editable.focus();
        let range = selection.current;
        if (!range || !editable.contains(range.commonAncestorContainer)) {
            range = document.createRange();
            range.selectNodeContents(editable);
            range.collapse(false);
        }
        const current = window.getSelection();
        current.removeAllRanges();
        current.addRange(range);
        return range;
    };

    const publish = () => {
        const updated = serializeArticleBody(editor.current.innerHTML);
        lastValue.current = updated;
        onChange(updated);
        saveSelection();
    };

    const runTool = (id) => {
        setError("");
        saveSelection();
        if (id === "image") {
            fileInput.current.click();
            return;
        }
        if (id === "link") {
            setLinkValue("");
            setShowLink(true);
            return;
        }
        restoreSelection();
        if (id === "heading") {
            const isHeading = document.queryCommandValue("formatBlock").toLowerCase() === "h2";
            document.execCommand("formatBlock", false, isHeading ? "p" : "h2");
        } else if (id === "clear") {
            document.execCommand("removeFormat");
            document.execCommand("unlink");
            document.execCommand("formatBlock", false, "p");
        } else {
            document.execCommand(id);
        }
        publish();
    };

    const insertLink = () => {
        const href = articleLink(linkValue.trim());
        if (!href) {
            setError("Введите адрес ссылки, начинающийся с http:// или https://.");
            return;
        }
        restoreSelection();
        if (window.getSelection().isCollapsed) {
            const link = document.createElement("a");
            link.href = href;
            link.textContent = href;
            document.execCommand("insertHTML", false, link.outerHTML);
        } else {
            document.execCommand("createLink", false, href);
        }
        setShowLink(false);
        setError("");
        publish();
    };

    const insertImage = (event) => {
        const file = event.currentTarget.files[0];
        event.currentTarget.value = "";
        if (!file) return;
        if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
            setError("Выберите непустое изображение JPEG, PNG, WebP или GIF размером до 2 МБ.");
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            if (!editor.current || !editor.current.isContentEditable) return;
            if (articleBodyIsTooLarge(editor.current.innerHTML + reader.result)) {
                setError("Изображение не помещается в статью. Выберите файл меньшего размера.");
                return;
            }
            const picture = document.createElement("img");
            picture.src = reader.result;
            picture.alt = file.name;

            const editable = editor.current;
            const range = restoreSelection();
            const before = document.createRange();
            before.selectNodeContents(editable);
            before.setEnd(range.startContainer, range.startOffset);
            const after = document.createRange();
            after.selectNodeContents(editable);
            after.setStart(range.endContainer, range.endOffset);

            const needsBefore = !rangeHasContent(before);
            const needsAfter = !rangeHasContent(after);
            const imageLine = `<p>${picture.outerHTML}</p>`;
            document.execCommand("insertHTML", false,
                (needsBefore ? imageSpacerMarkup : "") + imageLine + (needsAfter ? imageSpacerMarkup : ""));
            prepareImageTextLines(editable);

            const line = needsBefore ? editable.firstElementChild : needsAfter ? editable.lastElementChild : null;
            if (line?.hasAttribute("data-wiki-image-spacer")) {
                const caret = document.createRange();
                caret.selectNodeContents(line);
                caret.collapse(true);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(caret);
            }
            setError("");
            publish();
        };
        reader.onerror = () => setError("Не удалось открыть выбранное изображение.");
        reader.readAsDataURL(file);
    };

    return (
        <div className="wiki__body-editor">
            <div className="wiki__toolbar" role="group" aria-label="Форматирование текста">
                {tools.map(({ id, label, icon }) => (
                    <button
                        key={id}
                        type="button"
                        aria-label={label}
                        title={label}
                        disabled={disabled}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => runTool(id)}
                    >
                        {icon}
                    </button>
                ))}
            </div>
            <input ref={fileInput} type="file" accept={imageTypes.join(",")} onChange={insertImage} disabled={disabled} hidden />
            {showLink && (
                <div className="wiki__link-controls">
                    <input
                        ref={linkInput}
                        aria-label="Адрес ссылки"
                        placeholder="https://"
                        value={linkValue}
                        disabled={disabled}
                        onChange={event => {
                            setLinkValue(event.target.value);
                            setError("");
                        }}
                        onKeyDown={event => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                insertLink();
                            }
                            if (event.key === "Escape") {
                                setShowLink(false);
                                setError("");
                                restoreSelection();
                            }
                        }}
                    />
                    <button type="button" disabled={disabled} onClick={insertLink}>Вставить ссылку</button>
                    <button type="button" onClick={() => {
                        setShowLink(false);
                        setError("");
                        restoreSelection();
                    }}>Отмена</button>
                </div>
            )}
            {error && <p className="wiki__edit-error" role="alert">{error}</p>}
            <div
                ref={editor}
                className="wiki__body-text"
                role="textbox"
                aria-label="Основной текст"
                aria-multiline="true"
                aria-disabled={disabled}
                data-placeholder="Основной текст..."
                contentEditable={!disabled}
                onInput={publish}
                onBlur={saveSelection}
                onMouseUp={saveSelection}
                onKeyUp={saveSelection}
                onDrop={event => event.preventDefault()}
                onPaste={event => {
                    event.preventDefault();
                    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
                    publish();
                }}
            />
        </div>
    );
}
