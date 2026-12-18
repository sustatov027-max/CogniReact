import React, { useContext, useEffect, useRef, useState } from 'react';
import "./Chats.css"
import MessageList from './MessageList';
import * as signalR from "@microsoft/signalr";
import { showToast, COGNI_API_URL, CHAT_API_URL } from '../../services/globals';
import ChatList from './ChatList';
import { useSearchParams } from 'react-router-dom';
import { Context } from '../..';

class ChatObject {
    constructor({ id = null, name = null, isDm = null, members = null, lastMessage = null, ownerId = null, unreadCount = null } = {}) {
        this.id = id;
        this.name = name;
        this.isDm = isDm;
        this.members = members;
        this.lastMessage = lastMessage;
        this.ownerId = ownerId;
        this.unreadCount = unreadCount;
    }
}

class MessageObject {
    constructor({ messageId = null, chatId = null, senderId = null, msg = null, date = null, isEdited = null, isFunctional = null, attachments = [], messageStatuses = [] } = {}) {
        this.messageId = messageId;
        this.chatId = chatId;
        this.senderId = senderId;
        this.msg = msg;
        this.date = date;
        this.isEdited = isEdited;
        this.isFunctional = isFunctional;
        this.attachments = attachments;
        this.messageStatuses = messageStatuses;
    }
}

export default function Chats() {
    const userId = localStorage.getItem('userId');
    const [currentToken, setCurrentToken] = useState(localStorage.getItem('aToken'));
    const [chats, setChats] = useState({});
    const [idToUsername, setIdToUsername] = useState({});
    const [dms, setDms] = useState({});
    const [chatsFetched, setChatsFetched] = useState(false);
    const [searchParams] = useSearchParams();
    const [chatOpen, setChatOpen] = useState(searchParams.get("dm"));
    const chatOpenRef = useRef(null);
    chatOpenRef.current = chatOpen;
    const [chatMsgs, setChatMsgs] = useState({});
    const [chatReadByOther, setChatReadByOther] = useState({});
    const [startDmOnMessage, setStartDmOnMessage] = useState(null);
    const [connection, setConnection] = useState(null);
    const connectionRef = useRef(null);
    const pendingMessageAction = useRef(null);

    const finishMessageAction = (error) => {
        const action = pendingMessageAction.current;
        if (!action) return;

        pendingMessageAction.current = null;
        clearTimeout(action.timeout);
        if (error) {
            action.reject(error);
        } else {
            action.resolve();
        }
    };

    const runMessageAction = ({ chatId, messageId }, newMessage) => {
        const conn = connectionRef.current;
        if (conn?.state !== signalR.HubConnectionState.Connected) {
            return Promise.reject(new Error("Нет подключения к чату. Попробуйте ещё раз."));
        }
        if (pendingMessageAction.current) {
            return Promise.reject(new Error("Дождитесь завершения предыдущего действия."));
        }

        const isEdit = newMessage !== undefined;
        return new Promise((resolve, reject) => {
            const action = {
                chatId,
                messageId,
                newMessage,
                event: isEdit ? "MsgEdited" : "MsgDeleted",
                resolve,
                reject,
                timeout: setTimeout(() => {
                    finishMessageAction(new Error("Сервер не подтвердил действие. Проверьте сообщение и попробуйте ещё раз."));
                }, 10000),
            };
            pendingMessageAction.current = action;

            const request = isEdit
                ? conn.invoke("EditMessage", messageId, newMessage)
                : conn.invoke("DeleteMessage", messageId);
            request.catch(error => {
                if (pendingMessageAction.current === action) {
                    console.error("Ошибка действия с сообщением:", error);
                    finishMessageAction(new Error("Не удалось выполнить действие. Проверьте подключение и попробуйте ещё раз."));
                }
            });
        });
    };

    const confirmMessageAction = (event, notification) => {
        const action = pendingMessageAction.current;
        if (action?.event === event
            && String(action.chatId) === String(notification.chatId)
            && Number(action.messageId) === Number(notification.messageId)
            && (event !== "MsgEdited" || action.newMessage === notification.newMessage)) {
            finishMessageAction();
        }
    };

    const {store} = useContext(Context);

    useEffect(() => {

        const userId = localStorage.getItem('userId');

        const fetchUserImage = async () => {
        try {
            const userInfo = await store.userInfo(userId);
        } catch (error) {
            console.error("Failed to fetch user data:", error);
        }
        };

    fetchUserImage();

        const timer = setTimeout(() => {
            setCurrentToken(localStorage.getItem('aToken'));
        }, 500);
        return () => clearTimeout(timer);
    }, []);

    const getMsgs = (chatId, startId, toNew, amount) => {
        console.log("Requesting messages...", chatId, startId, toNew, amount);
        if (connectionRef.current) {
            connectionRef.current.invoke("getMsgs", chatId, startId, toNew, amount);
        }
    };

    const openChat = (chatId) => {
        chatOpenRef.current = chatId;
        setChatOpen(chatId);
        setChatMsgs({});
        setStartDmOnMessage(null);
        getMsgs(chatId, -1, false, 30);
    };

    const tryOpenDm = (targetUserId) => {
        const targetId = String(targetUserId);
        const existingChatId = dms[targetId];
        if (existingChatId) {
            openChat(existingChatId);
            return;
        }
        chatOpenRef.current = targetId;
        setChatOpen(targetId);
        setChatMsgs({});
        setStartDmOnMessage(true);
    };

    const createGroup = async (groupName, memberIds) => {
        const conn = connectionRef.current;
        if (conn?.state !== signalR.HubConnectionState.Connected) {
            throw new Error("Нет подключения к чату");
        }
        await conn.invoke("CreateGroup", groupName.trim(), memberIds.map(String));
    };

    const closeChat = () => {
        chatOpenRef.current = null;
        setChatOpen(null);
        setChatMsgs({});
        setStartDmOnMessage(null);
    };

    const sendDeleteChat = (chatId) => {
        if (connectionRef.current) {
            connectionRef.current.invoke("deleteChat", chatId);
        }
    };

    const fetchUsers = async (user_ids) => {
        const response = await fetch(`${COGNI_API_URL}/user/GetUsersByIds`, {
            method: "POST",
            body: JSON.stringify(user_ids),
            headers: {
                "Content-Type": "application/json"
            }
        });
    
        if (response.ok) {
            const users = await response.json();
            for (const user of users) {
                setIdToUsername(prev => ({
                    ...prev,
                    [user.id]: `${user.name} ${user.surname}`
                }));
            }
            return users;
        } else {
            showToast("Failed to fetch users.");
            return null;
        }
    };

    const getUsername = async (userid) => {
        let username = idToUsername[userid];
        if (username == null) {
            let response = await fetchUsers([userid]);
            if (response != null) {
                for (const user of response) {
                    if (user.id == userid) {
                        return `${user.name} ${user.surname}`;
                    }
                }
            }
            username = idToUsername[userid];
            if (username == null) {
                console.log("Can't find username");
                username = "Unknown";
            }
        }
        return username;
    };

    // Эффект для управления подключением SignalR
    useEffect(() => {
        if (!currentToken) return;

        const conn = new signalR.HubConnectionBuilder()
            .withUrl(`${CHAT_API_URL}/chat/hub?token=${currentToken}`)
            .withAutomaticReconnect()
            .build();
        let isMounted = true;
        setConnection(null);

        const initConnection = async () => {
            try {
                await conn.start();
                if (!isMounted) return;

                connectionRef.current = conn;
                setupChatHandlers(conn);
                setConnection(conn);
                await fetchChats(conn);
            } catch (error) {
                if (!isMounted) return;
                console.error("Error establishing SignalR connection:", error);
                showToast("Failed to connect to chat service");
            }
        };

        initConnection();

        return () => {
            isMounted = false;
            finishMessageAction(new Error("Подключение к чату закрыто."));
            if (connectionRef.current === conn) connectionRef.current = null;
            conn.off("ChatList");
            conn.off("NewChatAdded");
            conn.off("ChatRemoved");
            conn.off("Msgs");
            conn.off("NewMsg");
            conn.off("MsgEdited");
            conn.off("MsgDeleted");
            conn.off("ErrorResponse");
            conn.off("MsgsReaden");
            conn.off("ChatReadStatus");
            conn.stop().catch(error => console.error("Error stopping SignalR connection:", error));
        };
    }, [currentToken]);

    const setupChatHandlers = (conn) => {
        conn.on("ErrorResponse", (reason) => {
            if (pendingMessageAction.current) {
                finishMessageAction(new Error(String(reason)));
                return;
            }
            showToast(String(reason));
        });
        // Обработчик списка чатов
        conn.on("ChatList", (notification) => {
            const updatedChats = {};
            const updatedDms = {};
            
            notification.forEach(chat => {
                const c = new ChatObject(chat);
                updatedChats[c.id] = c;
                if (c.isDm && c.members?.length >= 2) {
                    const otherUserId = c.members[0] === userId ? c.members[1] : c.members[0];
                    updatedDms[otherUserId] = c.id;
                }
            });
            
            setDms(updatedDms);
            setChats(updatedChats);
            setChatsFetched(true);
        });

        conn.on("NewChatAdded", (notification) => {
            const chat = new ChatObject({
                name: notification.name,
                id: notification.chatId,
                isDm: notification.isDm,
                members: notification.members,
                lastMessage: notification.lastMessage,
                unreadCount: notification.unreadCount
            });
            
            setChats(prev => ({...prev, [chat.id]: chat}));
            
            if (chat.isDm && chat.members?.length >= 2) {
                const otherUserId = chat.members[0] === userId ? chat.members[1] : chat.members[0];
                setDms(prev => ({...prev, [otherUserId]: chat.id}));
                if (String(chatOpenRef.current) === String(otherUserId)) {
                    openChat(chat.id);
                }
            }
        });

        conn.on("ChatRemoved", (notification) => {
            console.log("Chat removed:", notification.chatId);
            setChats(prevChats => {
                const updatedChats = {...prevChats};
                delete updatedChats[notification.chatId];
                return updatedChats;
            });
        });

        conn.on("Msgs", (msgs) => {
            const activeChatId = chatOpenRef.current;
            if (activeChatId == null) return;
            const activeMessages = msgs.filter(msg => String(msg.chatId) === String(activeChatId));
            if (msgs.length > 0 && activeMessages.length === 0) {
                return;
            }
            setStartDmOnMessage(msgs.length === 0 && String(searchParams.get("dm")) === String(activeChatId));
            setChatMsgs(prev => {
                const updated = { ...prev };
                activeMessages.forEach(msg => {
                    updated[msg.messageId] = new MessageObject(msg);
                });
                return updated;
            });
        });

        conn.on("NewMsg", (msg) => {
            const countsAsUnread = msg.isFunctional || String(msg.senderId) !== String(userId);
            const isActiveChat = String(msg.chatId) === String(chatOpenRef.current);
            if (isActiveChat) {
                setChatMsgs(prev => ({
                    ...prev,
                    [msg.messageId]: new MessageObject(msg)
                }));
            }

            setChats(prev => {
                const chat = prev[msg.chatId];
                if (!chat) return prev;
                const lastId = chat.lastMessage?.messageId ?? -1;
                if (Number(msg.messageId) <= Number(lastId)) {
                    return prev;
                }
                return {
                    ...prev,
                    [msg.chatId]: {
                        ...chat,
                        lastMessage: new MessageObject(msg),
                        unreadCount: (chat.unreadCount ?? 0) + (countsAsUnread ? 1 : 0)
                    }
                };
            });
        });

        conn.on("MsgEdited", (notification) => {
            setChatMsgs(prev => {
                const message = prev[notification.messageId];
                if (!message) return prev;
                return {
                    ...prev,
                    [notification.messageId]: {
                        ...message,
                        msg: notification.newMessage,
                        isEdited: true
                    }
                };
            });

            setChats(prev => {
                const chat = prev[notification.chatId];
                if (!chat || chat.lastMessage?.messageId !== notification.messageId) {
                    return prev;
                }
                return {
                    ...prev,
                    [notification.chatId]: {
                        ...chat,
                        lastMessage: {
                            ...chat.lastMessage,
                            msg: notification.newMessage,
                            isEdited: true
                        }
                    }
                };
            });
            confirmMessageAction("MsgEdited", notification);
        });

        conn.on("MsgDeleted", (notification) => {
            setChatMsgs(prev => {
                const updated = { ...prev };
                delete updated[notification.messageId];
                return updated;
            });
            setChats(prev => {
                const chat = prev[notification.chatId];
                if (!chat || chat.lastMessage?.messageId !== notification.messageId) {
                    return prev;
                }
                return {
                    ...prev,
                    [notification.chatId]: {
                        ...chat,
                        lastMessage: {
                            ...chat.lastMessage,
                            msg: "Сообщение удалено"
                        }
                    }
                };
            });
            confirmMessageAction("MsgDeleted", notification);
        });

        conn.on("MsgsReaden", ({ chatId, unreadCount, user_id, lastMessageId }) => {
            if (user_id && String(user_id) !== String(userId)) {
                setChatReadByOther(prev => ({
                    ...prev,
                    [chatId]: Math.max(prev[chatId] ?? 0, Number(lastMessageId ?? 0))
                }));
                return;
            }
            setChats(prev => {
                const chat = prev[chatId];
                if (!chat) return prev;
                return {
                    ...prev,
                    [chatId]: {
                        ...chat,
                        unreadCount
                    }
                };
            });
        });

        conn.on("ChatReadStatus", ({ chatId, lastReadMessageId }) => {
            setChatReadByOther(prev => ({
                ...prev,
                [chatId]: Math.max(prev[chatId] ?? 0, Number(lastReadMessageId ?? 0))
            }));
        });
    };

    const fetchChats = async (conn) => {
        try {
            await conn.invoke("GetChatList");
        } catch (error) {
            console.error("Error fetching chats:", error);
            showToast("Failed to load chats");
        }
    };

    useEffect(() => {
        if (chatOpen != null) {
            tryOpenDm(chatOpen);
        }
    }, [chatsFetched]);

    useEffect(() => {
        if (!connection) return;
        const sendHeartbeat = () => {
            if (connection.state !== signalR.HubConnectionState.Connected) {
                return;
            }
            connection.invoke("ImHere").catch(error => {
                console.error("Ошибка ImHere:", error);
            });
        };
        sendHeartbeat();
        const timer = setInterval(sendHeartbeat, 1000);
        return () => clearInterval(timer);
    }, [connection]);

    if (!currentToken) {
        console.error("Token not found in localStorage");
        showToast("Token not found in localStorage");
        return null;
    }

    if (!connection) {
        return (
            <div className="messages">
                <div className="messages__chat" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "var(--col-text-desc)", fontFamily: "Montserrat" }}>
                    Подключение к чату...
                </div>
            </div>
        );
    }

    return (
        <div className="messages">
            <ChatList 
                getUsername={getUsername} 
                chats={chats} 
                userId={userId} 
                shown={chatOpen == null} 
                onClick={openChat}
                onStartDm={tryOpenDm}
                onCreateGroup={createGroup}
            />
            {chatOpen == null ||
                <MessageList 
                    key={chatOpen}
                    getUsername={getUsername} 
                    userId={userId} 
                    chatObject={chats[chatOpen]} 
                    chatId={chatOpen} 
                    onClose={closeChat} 
                    connectionRef={connectionRef} 
                    runMessageAction={runMessageAction}
                    chatMsgs={chatMsgs} 
                    lastReadByOther={Number(chatReadByOther[chatOpen] ?? 0)}
                    startDmOnMessage={startDmOnMessage}
                />
            }
        </div>
    );
}
