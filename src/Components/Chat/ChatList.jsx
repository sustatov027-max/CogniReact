import React, { useContext, useEffect, useState } from 'react';
import ChatItem from './ChatItem';
import Placeholder from './img/placeholder.png';
import { Context } from "../..";



export default function ChatList({chats, getUsername, userId, shown, onClick, onStartDm, onCreateGroup}) {

    const [usersAvatars, setUsersAvatars] = useState(new Map());
    const [usersMBTI, setUsersMBTI] = useState(new Map());
    const [modalMode, setModalMode] = useState(null); // null | "dm" | "group"
    const [availableUsers, setAvailableUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [groupName, setGroupName] = useState("");
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [modalError, setModalError] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const {store} = useContext(Context);

    let chatsTemp = Object.entries(chats);
    let chatsSortByTime = [];
    for (let i = 0; i < chatsTemp.length; i++) {
        let time = chatsTemp[i][1].lastMessage?.date ? new Date(chatsTemp[i][1].lastMessage.date).getTime() : 0;
        chatsSortByTime.push([i, time])
    }

    chatsSortByTime.sort((a, b) => a[1] - b[1]);
    let chatsSorted = [];
    chatsSortByTime.forEach((element) => chatsSorted.push(chatsTemp[element[0]]));

    useEffect(() => {
        let buddyIds = [];

        for (let i = 0; i < Object.entries(chats).length; i++) {
            if (Object.entries(chats)[i][1].isDm) {
                var buddyId = Object.entries(chats)[i][1].members[0] == userId ? Object.entries(chats)[i][1].members[1] : Object.entries(chats)[i][1].members[0];
                buddyIds.push(buddyId);
            }
        }
        

        const fetchUsers = async () => {
            try {
            if (buddyIds.length === 0) {
                setUsersAvatars(new Map());
                setUsersMBTI(new Map());
                return;
            }
            const users = await store.getAllUsersChats(buddyIds);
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
            }
    
        }
        fetchUsers();
        }, [chats]);

    const openModal = async (mode) => {
        setModalMode(mode);
        setSearchQuery("");
        setGroupName("");
        setSelectedUsers([]);
        setModalError("");
        setUsersLoading(true);
        try {
            const users = await store.getAllUsers();
            const filtered = Array.isArray(users)
                ? users.filter((u) => String(u.id) !== String(userId))
                : [];
            setAvailableUsers(filtered);
        } catch (error) {
            console.error("Failed to load users:", error);
            setModalError("Не удалось загрузить список пользователей");
        } finally {
            setUsersLoading(false);
        }
    };

    const closeModal = () => {
        setModalMode(null);
        setModalError("");
    };

    const toggleUserSelection = (id) => {
        const strId = String(id);
        setSelectedUsers((prev) =>
            prev.includes(strId) ? prev.filter((item) => item !== strId) : [...prev, strId]
        );
    };

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        const trimmedName = groupName.trim();
        if (!trimmedName) {
            setModalError("Введите название группы");
            return;
        }
        if (selectedUsers.length === 0) {
            setModalError("Выберите хотя бы одного участника");
            return;
        }
        setModalError("");
        setIsCreating(true);
        try {
            await onCreateGroup(trimmedName, selectedUsers);
            closeModal();
        } catch (error) {
            setModalError(error.message || "Не удалось создать группу");
        } finally {
            setIsCreating(false);
        }
    };

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filteredUsers = availableUsers.filter((u) => {
        if (!normalizedQuery) return true;
        const fullName = `${u.name ?? ""} ${u.surname ?? ""}`.toLowerCase();
        const mbti = (u.typeMbti ?? "").toLowerCase();
        return fullName.includes(normalizedQuery) || mbti.includes(normalizedQuery);
    });
    
    return (
        <>
            <section className="messages__header" style={{display: shown ? "flex" : "none"}}>
                <h2 className="messages__heading">Чаты</h2>
                <div className="messages__actions">
                    <button type="button" className="messages__action-btn" onClick={() => openModal("dm")}>
                        + Диалог
                    </button>
                    <button type="button" className="messages__action-btn" onClick={() => openModal("group")}>
                        + Группа
                    </button>
                </div>
            </section>
            <section className="messages__chats" style={{display: shown ? "block" : "none"}}>
                {chatsSorted.length === 0 ? (
                    <div className="messages__empty">
                        У вас пока нет чатов. Нажмите «+ Диалог» или «+ Группа», чтобы начать общение.
                    </div>
                ) : (
                    <ul className="messages__list">
                        {chatsSorted.reverse().map(([id, chat]) => (
                            <ChatItem getUsername={getUsername} userMbti={usersMBTI.get((chat.isDm ? (chat.members[0] == userId ? chat.members[1].toString() : chat.members[0].toString()) : null))}
                            userImage={usersAvatars.get((chat.isDm ? (chat.members[0] == userId ? chat.members[1].toString() : chat.members[0].toString()) : null))} key={id} userId={userId} id={id} chat={chat} onClick={() => onClick(id)}/>
                        ))}
                    </ul>
                )}
            </section>

            {modalMode && (
                <div className="chat-modal-backdrop" onClick={closeModal}>
                    <div className="chat-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="chat-modal__header">
                            <h3 className="chat-modal__title">
                                {modalMode === "dm" ? "Новый диалог" : "Новая группа"}
                            </h3>
                            <button type="button" className="chat-modal__close" onClick={closeModal}>
                                ×
                            </button>
                        </div>

                        <form className="chat-modal__form" onSubmit={modalMode === "group" ? handleCreateGroup : (e) => e.preventDefault()}>
                            {modalMode === "group" && (
                                <input
                                    type="text"
                                    className="chat-modal__input"
                                    placeholder="Название группы"
                                    value={groupName}
                                    onChange={(e) => setGroupName(e.target.value)}
                                />
                            )}

                            <input
                                type="text"
                                className="chat-modal__input"
                                placeholder="Поиск пользователя..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />

                            {modalError && <div className="chat-modal__error">{modalError}</div>}

                            <div className="chat-modal__users">
                                {usersLoading ? (
                                    <div className="chat-modal__hint">Загрузка пользователей...</div>
                                ) : filteredUsers.length === 0 ? (
                                    <div className="chat-modal__hint">Пользователи не найдены</div>
                                ) : (
                                    filteredUsers.map((u) => {
                                        const isSelected = selectedUsers.includes(String(u.id));
                                        return (
                                            <button
                                                key={u.id}
                                                type="button"
                                                className={`chat-modal__user ${isSelected ? "chat-modal__user--selected" : ""}`}
                                                onClick={() => {
                                                    if (modalMode === "dm") {
                                                        closeModal();
                                                        onStartDm(u.id);
                                                    } else {
                                                        toggleUserSelection(u.id);
                                                    }
                                                }}
                                            >
                                                <img
                                                    className="chat-modal__avatar"
                                                    src={u.activeAvatar || Placeholder}
                                                    alt=""
                                                />
                                                <span className="chat-modal__user-info">
                                                    <span className="chat-modal__user-name">
                                                        {u.name} {u.surname}
                                                    </span>
                                                    {u.typeMbti && (
                                                        <span className="chat-modal__user-mbti">
                                                            {u.typeMbti}
                                                        </span>
                                                    )}
                                                </span>
                                                {modalMode === "group" && (
                                                    <span className="chat-modal__check">
                                                        {isSelected ? "✓" : "+"}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>

                            {modalMode === "group" && (
                                <button
                                    type="submit"
                                    className="chat-modal__submit"
                                    disabled={isCreating}
                                >
                                    {isCreating ? "Создание..." : `Создать группу (${selectedUsers.length})`}
                                </button>
                            )}
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
