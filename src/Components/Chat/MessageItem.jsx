import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import "./Messages.css"
import { MINIO_API_URL } from '../../services/globals';
import { getFileExtension } from './MessageList';

export default function MessageItem({userId, messageObject, lastReadByOther = 0, runMessageAction}) {
    const [isEditing, setIsEditing] = useState(false);
    const [showActions, setShowActions] = useState(false);
    const [editText, setEditText] = useState(messageObject.msg);
    const [isSaving, setIsSaving] = useState(false);
    const [actionError, setActionError] = useState("");
    const actionButton = useRef(null);
    const actionPanel = useRef(null);
    const editor = useRef(null);
    const actionPanelId = useId();
    const isOwn = String(messageObject.senderId) === String(userId);
    const date = new Date(messageObject.date);
    const dateTimeStr = date.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: false });

    useLayoutEffect(() => {
        if (isEditing) editor.current?.focus();
    }, [isEditing]);

    useLayoutEffect(() => {
        if (!showActions) return;

        const button = actionButton.current;
        const panel = actionPanel.current;
        const anchor = button.getBoundingClientRect();
        const { width, height } = panel.getBoundingClientRect();
        const edge = 8;
        const gap = 4;
        const below = anchor.bottom + gap;
        const above = anchor.top - height - gap;
        const top = below + height > window.innerHeight - edge && above >= edge ? above : below;
        panel.style.top = `${Math.max(edge, Math.min(top, window.innerHeight - height - edge))}px`;
        panel.style.left = `${Math.max(edge, Math.min(anchor.right - width, window.innerWidth - width - edge))}px`;
        panel.querySelector("button")?.focus({ preventScroll: true });

        const close = () => setShowActions(false);
        const closeOutside = (event) => {
            if (!panel.contains(event.target) && !button.contains(event.target)) close();
        };
        const handleEscape = (event) => {
            if (event.key === "Escape") {
                close();
                button.focus({ preventScroll: true });
            }
        };

        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("focusin", closeOutside);
        document.addEventListener("keydown", handleEscape);
        window.addEventListener("resize", close);
        window.addEventListener("scroll", close, true);
        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            document.removeEventListener("focusin", closeOutside);
            document.removeEventListener("keydown", handleEscape);
            window.removeEventListener("resize", close);
            window.removeEventListener("scroll", close, true);
        };
    }, [showActions]);

    const submitAction = async (newMessage) => {
        setActionError("");
        setIsSaving(true);
        try {
            await runMessageAction(messageObject, newMessage);
            setIsEditing(false);
        } catch (error) {
            setActionError(error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const saveEdit = async () => {
        const newMessage = editText.trim();
        if (!newMessage) {
            setActionError("Сообщение не может быть пустым");
            return;
        }
        await submitAction(newMessage);
    };

    const deleteMessage = () => {
        setShowActions(false);
        actionButton.current?.focus({ preventScroll: true });
        if (!window.confirm("Удалить это сообщение?")) return;
        submitAction();
    };

    if (messageObject.isFunctional) {
        return <span className="chat__message-func">
            <span>{messageObject.msg}</span>
        </span>;
    }

    return (
        <div className="chat__message-wrapper">
            <div className={isOwn ? "chat__message chat__message--own" : "chat__message"}>
                {isEditing ? (
                    <div className="chat__message-editor">
                        <textarea
                            aria-label="Текст сообщения"
                            ref={editor}
                            value={editText}
                            disabled={isSaving}
                            onChange={event => {
                                setEditText(event.target.value);
                                setActionError("");
                            }}
                        />
                        <div className="chat__message-editor-actions">
                            <button type="button" onClick={saveEdit} disabled={isSaving}>
                                {isSaving ? "Сохраняем…" : "Сохранить"}
                            </button>
                            <button type="button" disabled={isSaving} onClick={() => {
                                setIsEditing(false);
                                setActionError("");
                            }}>
                                Отмена
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <span>{messageObject.msg}</span>
                        {messageObject.attachments?.map(link => createMediaComponent(link))}
                        {messageObject.isEdited && (<span className="chat__edited">изменено</span>)}
                        <span className="chat__time">
                            {dateTimeStr}
                            {isOwn && (
                                <span
                                    className={`chat__ticks ${Number(messageObject.messageId) <= Number(lastReadByOther) ? "chat__ticks--read" : ""}`}
                                    title={Number(messageObject.messageId) <= Number(lastReadByOther) ? "Прочитано" : "Отправлено"}
                                >
                                    {Number(messageObject.messageId) <= Number(lastReadByOther) ? "✓✓" : "✓"}
                                </span>
                            )}
                        </span>
                        {isOwn && (
                            <div className="chat__message-actions">
                                <button
                                    type="button"
                                    ref={actionButton}
                                    aria-label={isSaving ? "Удаляем сообщение" : "Действия с сообщением"}
                                    aria-expanded={showActions}
                                    aria-controls={showActions ? actionPanelId : undefined}
                                    disabled={isSaving}
                                    onClick={() => setShowActions(!showActions)}
                                >
                                    ⋯
                                </button>
                                {showActions && createPortal(
                                    <div className="chat__message-action-panel" id={actionPanelId} ref={actionPanel}>
                                        <button type="button" onClick={() => {
                                            setShowActions(false);
                                            setActionError("");
                                            setEditText(messageObject.msg ?? "");
                                            setIsEditing(true);
                                        }}>
                                            Редактировать
                                        </button>
                                        <button type="button" onClick={deleteMessage}>Удалить</button>
                                    </div>,
                                    document.body
                                )}
                            </div>
                        )}
                    </>
                )}
                {actionError && <p className="chat__message-error" role="alert">{actionError}</p>}
            </div>
        </div>
    );
}



function createMediaComponent(fileLink) {
    const extension = getFileExtension(fileLink);
    const fullLink = `${MINIO_API_URL}${fileLink}`;

    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension)) {
        return (
            <div key={fullLink} className="media-component image flex">
                <img src={fullLink} alt="Image" className="image" />
            </div>
        );
    }

    if (['mp4', 'webm', 'ogg', 'avi'].includes(extension)) {
        return (
            <div key={fullLink} className="media-component video flex">
                <video controls width="100%">
                    <source src={fullLink} type={`video/${extension}`} />
                </video>
            </div>
        );
    }

    if (['mp3', 'ogg', 'wav', 'aac'].includes(extension)) {
        return (
            <div key={fullLink} className="media-component audio flex">
                <audio controls>
                    <source src={fullLink} type={`audio/${extension}`} />
                </audio>
            </div>
        );
    }

    const fileName = decodeURIComponent(
        fileLink.split('/').pop().split('?')[0]
    );

    return (
        <div key={fullLink} className="media-component file">
            <span className="file-extension">
                {extension.toUpperCase() || 'FILE'}
            </span>
            <a href={fullLink} target="_blank" rel="noopener noreferrer" download>
                {fileName || 'Скачать файл'}
            </a>
        </div>
    );
}
