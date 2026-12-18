import React, { useContext, useEffect, useRef, useState } from 'react';
import "./Messages.css"
import MessageItem from './MessageItem';

import { COGNI_API_URL, showToast } from '../../services/globals';

import { ReactComponent as SubmitIcon } from './img/submit.svg';
import { ReactComponent as ArrowIcon } from './img/arrow.svg';
import Placeholder from "./img/placeholder.png";
import { Context } from "../..";
import { useNavigate } from 'react-router-dom';
import { HubConnectionState } from "@microsoft/signalr";

// chatId is very important! We cant get it from chatObject due query param
export default function MessageList({chatId, getUsername, chatObject, userId, onClose, chatMsgs, lastReadByOther = 0, connectionRef, startDmOnMessage, runMessageAction}) {
    const [inputText, setInputText] = useState("");
    const [ext, setExt] = useState([]);

    console.log("Message list conn: ", connectionRef);
    const sendMessage = async (ext=null) => {
        if (startDmOnMessage == null) {
            console.log("Chat is loading, please wait");
            return;
        }
        const message = inputText.trim();
        console.log("sendMSG", message);
        setInputText("");
        if (message != "" || (ext != null && ext.length > 0)) {
            try {
                if (startDmOnMessage) {
                    await connectionRef.current.invoke("StartDm", String(chatId), message);
                } else {
                    await connectionRef.current.invoke("SendMsg", String(chatId), message, ext ?? []);
                }
            } catch (error) {
                console.error("Ошибка отправки сообщения:", error);
                showToast("Не удалось отправить сообщение");
            }
        }
    }

    const [chatName, setChatName] = useState(null);

    useEffect(() => {
        const fetchChatName = async () => {
            let dmUser = chatObject == null ? chatId : chatObject.isDm ? (chatObject.members[0] == userId ? chatObject.members[1] : chatObject.members[0]) : null;
            console.log("dmUser", dmUser)
            if (dmUser) {
                const name = await getUsername(dmUser);
                setChatName(name);
            } else {
                setChatName(chatObject.name);
            }
        };

        fetchChatName();
    }, [chatObject, userId, getUsername]);


    
    const sendFiles = (e, as_media=false) => {
        const files = e.target.files;
        if (files.length > 9) {
            showToast("You can select up to 9 files only.");
            return null;
        }
        for (let i = 0; i < files.length; i++) {
            if (files[i].size > 1 * 1024 * 1024 * 1024) {
                showToast(`File ${files[i].name} is too large. Max file size is 1GB.`);
                return null;
            }
        }
        uploadFiles(files, as_media);
    }
    const uploadFiles = async (files, as_media=false) => {
        const formData = new FormData();
        for (let i = 0; i < files.length; i++) {
            formData.append("files", files[i]);
        }
        try {
            const response = await fetch(`${COGNI_API_URL}/chat/files/upload`, {
                method: "POST",
                body: formData
            });
            if (!response.ok) {
                throw new Error("Upload failed");
            }
            const data = await response.json();
            console.log("Files uploaded successfully:", data);
            var links = data.links
            if (!as_media) {links = data.links.map(l => "FILE::" + l);}
            sendMessage(links);
        } catch (error) {
            showToast("Error uploading files: " + error.message);
        }
    }

    let dmUser = chatObject == null ? chatId : chatObject.isDm ? (chatObject.members[0] == userId ? chatObject.members[1] : chatObject.members[0]) : null;

    const [usersMBTI, setUsersMBTI] = useState(null);
    const [usersAvatars, setUsersAvatars] = useState(null);
    const {store} = useContext(Context);
    const [isLoading, setIsLoading] = useState(true);

    const navigate = useNavigate()

    const [isOnline, setIsOnline] = useState(false);
    const [isTyping, setIsTyping] = useState(false);

    const lastTypingRef = useRef(0);

    const lastReadRef = useRef(-1);
    const hasChat = Boolean(chatObject);

    useEffect(() => {
        lastReadRef.current = -1;
    }, [chatId]);

    useEffect(() => {
        if (isLoading) return;
        const markAsRead = () => {
            if (document.visibilityState !== "visible") return;
            const conn = connectionRef.current;
            if (conn?.state !== HubConnectionState.Connected) {
                return;
            }
            const unreadMessages = Object.values(chatMsgs).filter(msg =>
                String(msg.chatId) === String(chatId) && (msg.isFunctional || String(msg.senderId) !== String(userId)));
            if (unreadMessages.length === 0) return;
            const lastMessageId = Math.max(
                ...unreadMessages.map(msg => Number(msg.messageId))
            );
            if (lastMessageId <= lastReadRef.current) return;
            lastReadRef.current = lastMessageId;
            conn.invoke("ReadMessages", chatId, lastMessageId).catch(error => {
                if (lastReadRef.current === lastMessageId) {
                    lastReadRef.current = -1;
                }
                console.error("Ошибка отметки прочтения:", error);
            });
        };
        markAsRead();
        document.addEventListener("visibilitychange", markAsRead);
        const timer = setInterval(markAsRead, 1000);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", markAsRead);
        };
    }, [chatId, chatMsgs, isLoading, userId, connectionRef]);

    useEffect(() => {
        const conn = connectionRef.current;
        setIsOnline(false);
        setIsTyping(false);
        lastTypingRef.current = 0;
        if (!conn || !dmUser) return;
        const handleUsersOnline = (users) => {
            setIsOnline(users[String(dmUser)] === true);
        };
        const handleChatsTyping = (typingChats) => {
            const value = String(typingChats[chatId] ?? "0");
            const typingUser = value.match(/^\[(.+)\]$/);
            if (typingUser) {
                setIsTyping(
                    String(typingUser[1]) === String(dmUser)
                );
            } else {
                setIsTyping(Number(value) > 1);
            }
        };
        conn.on("UsersOnline", handleUsersOnline);
        conn.on("ChatsTyping", handleChatsTyping);
        const updateStatuses = () => {
            if (conn.state !== HubConnectionState.Connected) {
                setIsOnline(false);
                setIsTyping(false);
                return;
            }
            conn.invoke("GetUsersOnline", [String(dmUser)]).catch(error => {
                setIsOnline(false);
                console.error("Ошибка статуса:", error);
            });

            if (hasChat) {
                conn.invoke("GetChatsTyping", [String(chatId)]).catch(error => {
                    setIsTyping(false);
                    console.error("Ошибка статуса набора:", error);
                });
            }
        };

        updateStatuses();
        const timer = setInterval(updateStatuses, 1000);
        return () => {
            clearInterval(timer);
            conn.off("UsersOnline", handleUsersOnline);
            conn.off("ChatsTyping", handleChatsTyping);
        };
    }, [chatId, dmUser, hasChat, connectionRef]);

    useEffect(() => {
    
        const fetchUsers = async () => {
            setIsLoading(true);
            try {
            if (!dmUser) {
                setUsersAvatars(new Map());
                setUsersMBTI(new Map());
                return;
            }
            const users = await store.getAllUsersChats([dmUser]);
            var idToPicture = new Map();
            var idToMBTI = new Map();
            for (let i = 0; i < users.length; i++) {
                idToPicture.set(users[i].id.toString(), users[i].activeAvatar);
                idToMBTI.set(users[i].id.toString(), users[i].typeMbti);
            }
            setUsersAvatars(idToPicture);
            setUsersMBTI(idToMBTI);
            } catch (error) {
                console.error("Failed to fetch user data:", error);
            } finally {
                setIsLoading(false);
            }
    
        }
            fetchUsers();
        }, []);

        const toProfile = async (id) => {
            navigate("/profile/" + id);
        };

        const handleInputChange = (event) => {
            const value = event.target.value;
            setInputText(value);
            const conn = connectionRef.current;
            if (!value.trim() || !chatObject || document.visibilityState !== "visible" || conn?.state !== HubConnectionState.Connected) {
                return;
            }
            const now = Date.now();
            if (now - lastTypingRef.current < 500) {
                return;
            }
            lastTypingRef.current = now;
            conn.invoke("Typing", String(chatId)).catch(error => {
                console.error("Ошибка Typing:", error);
            });
        };

        if (isLoading) {
            return <></>;
        }

    return (
        <>
        {/* <button onClick={() => onClose()}>Close chat</button> */}
        <section className="messages__chat" id="messages">
            <div className="chat__header">
                <ArrowIcon className="chat__icon" onClick={(e) => onClose()}/>
                     <img onClick={(e) => dmUser && toProfile(dmUser)} className="chat__img" src={dmUser && usersAvatars.get(dmUser.toString()) ? usersAvatars.get(dmUser.toString()) : Placeholder} style={{cursor: dmUser ? "pointer" : "default"}}></img>
                     <div className="chat__info">
                        <h2 className="chat__name">{chatName}</h2>
                        <span className={`chat__status ${dmUser ? (isTyping ? "chat__status--typing" : isOnline ? "chat__status--online" : "") : ""}`}>
                            {dmUser ? (isTyping ? "печатает…" : isOnline ? "в сети" : "не в сети") : `${chatObject?.members?.length ?? 0} участников`}
                        </span>
                     </div>
                     <span className="chat__type">{dmUser ? usersMBTI.get(dmUser.toString()) : ""}</span>
            </div>
            <div className="chat__dialog">
                {Object.entries(chatMsgs).filter(([, msg]) =>
                        String(msg.chatId) === String(chatId)
                    ).sort(([, a], [, b]) =>
                        Number(b.messageId) - Number(a.messageId)
                    ).map(([id, msg]) => (
                        <MessageItem
                            key={id}
                            messageObject={msg}
                            userId={userId}
                            lastReadByOther={lastReadByOther}
                            runMessageAction={runMessageAction}
                        />
                    ))}
            </div>
            <form className='chat__write' onSubmit={(e) => { e.preventDefault(); sendMessage(); }}>
                <input className="chat__input" value={inputText} onChange={handleInputChange} placeholder="Сообщение"></input>
                <button type="submit" style={{background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", alignItems: "center"}} aria-label="Отправить сообщение">
                    <SubmitIcon style={{width: "32px", height: "32px"}}/>
                </button>
                <SubmitIcon onClick={(e) => {document.getElementById("media-input").click()}} style={{width: "32px", height: "32px", rotate: "45deg", cursor: "pointer"}}/>
                {/* <SubmitIcon onClick={(e) => {document.getElementById("files-input").click()}} style={{width: "32px", height: "32px"}}/> */}
            </form>
            <input type="file" id="files-input" multiple style={{display: "none"}} onChange={(e) => sendFiles(e, false)}/>
            <input type="file" id="media-input" multiple style={{display: "none"}} onChange={(e) => sendFiles(e, true)}/>
        </section>
        </>
    );
}


export function getFileExtension(filename) {
    const match = filename.match(/\.([^.]+)$/);
    return match ? match[1] : "txt";
}

export function removeUUID(filename) {
    return filename.replace(/^[a-f0-9-]+_/, '');
}

export function getFilename(filepath) {
    return filepath.split('/').pop();
}
