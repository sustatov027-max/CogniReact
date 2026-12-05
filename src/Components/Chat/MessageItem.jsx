import React, { useContext, useEffect, useRef, useState } from 'react';
import ChatItem from './ChatItem';
import "./Messages.css"
import { apiBase, MINIO_API_URL, showToast } from '../../services/globals';
import { getFileExtension } from './MessageList';

export default function MessageItem({userId, messageObject, connectionRef}) {
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(messageObject.msg);
    const isOwn = messageObject.senderId == userId;
    const date = new Date(messageObject.date);
    const dateTimeStr = date.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: false });
    if (!messageObject.isFunctional) {
        console.log("MESSAGE ID:", messageObject.messageId);
        console.log("SENDER:", messageObject.senderId);
        console.log("STATUSES:", messageObject.messageStatuses);
    }
    const saveEdit = async () => {
        const newMessage = editText.trim();
        if (!newMessage) {
            showToast("Сообщение не может быть пустым");
            return;
        }
        try {
            await connectionRef.current.invoke("EditMessage", messageObject.messageId, newMessage);
            setIsEditing(false);
        } catch (error) {
            console.error("Ошибка редактирования:", error);
            showToast("Не удалось изменить сообщение");
        }
    };

    const deleteMessage = async () => {
        if (!window.confirm("Удалить это сообщение?")) return;
        try {
            await connectionRef.current.invoke("DeleteMessage", messageObject.messageId);
        } catch (error) {
            console.error("Ошибка удаления:", error);
            showToast("Не удалось удалить сообщение");
        }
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
                    <>
                        <textarea value={editText} onChange={e => setEditText(e.target.value)}/>
                        <button onClick={saveEdit}>Сохранить</button>
                        <button onClick={() => {
                            setEditText(messageObject.msg);
                            setIsEditing(false);
                        }}>
                            Отмена
                        </button>
                    </>
                ) : (
                    <>
                        <span>{messageObject.msg}</span>
                        {messageObject.attachments?.map(link => createMediaComponent(link))}
                        {messageObject.isEdited && (<span className="chat__edited">изменено</span>)}
                        <span className="chat__time">{dateTimeStr}</span>
                        {isOwn && (
                            <div className="chat__message-actions">
                                <button onClick={() => {
                                    setEditText(messageObject.msg ?? "");
                                    setIsEditing(true);
                                }}>
                                    Редактировать
                                </button>
                                <button onClick={deleteMessage}>Удалить</button>
                            </div>
                        )}
                    </>
                )}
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
                <img src={fileLink} alt="Image" class="image" />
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
    return (
        <div key={fullLink} className="media-component unsupported">
            Unsupported media type: {extension}
        </div>
    );
}