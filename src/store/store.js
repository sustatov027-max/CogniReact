import { createUser, loginUser, checkUser } from "../services/auth.js";
import { checkSubscribe, getAllUsersChats, getCurrentArticle, getTagCatalog, getUserTagSelection, setUserTagSelection, subscribe, unSubscribe } from "../services/user.js";
import { getAllArticles } from "../services/user.js";
import { createNewArticle, togglePostReaction } from "../services/user.js";
import { getUserById, getUserPosts, getUserFriends, getAllUsers, updateUserNickname, getUserFriendsFull, getUsersFromName, getUserFriendsAmount, createPost, updateImageAvatar, updateImageBanner, updateUserDescription, updateUserPassword, updateUserMbti, updateArticle} from "../services/user.js";
import { removeImageAvatar, removeImageBanner } from "../services/user.js";

export default class Store {

    async getTagCatalog() {
        const response = await getTagCatalog();
        return response.data;
    }

    async getUserTagSelection(userId) {
        const response = await getUserTagSelection(userId);
        return response.data;
    }

    async setUserTagSelection(selection) {
        await setUserTagSelection(selection);
    }

    async register(user) {
        const response = await createUser(user);
        localStorage.setItem('aToken', response.data.accessToken);
        localStorage.setItem('rToken', response.data.refreshToken);
        localStorage.setItem('userId', response.data.id);
        return true;
    }

    async login(user) {
        try {
            const response = await loginUser(user);
            localStorage.setItem('aToken', response.data.accessToken);
            localStorage.setItem('rToken', response.data.refreshToken);
            localStorage.setItem('userId', response.data.id);
            // startSignalRConnection(response.data.accessToken);
            return true;
        } catch (e) {
            if (e.response?.status === 401) {
                return false;
            }
            console.error(e);
            throw e;
        }
    }

    async checkUser(email) {
        const response = await checkUser(email);
        return response.data;
    }

    async logout() {
            localStorage.removeItem('aToken');
            localStorage.removeItem('rToken');
            localStorage.removeItem('userId');
    }

    async userInfo(userId) {
        try {
            const response = await getUserById(userId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getPosts(userId) {
        try {
            const response = await getUserPosts(userId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async togglePostLike(postId) {
        return await togglePostReaction(postId);
    }

    async getFriends(userId) {
        try {
            const response = await getUserFriends(userId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getFriendsFull(userId) {
        try {
            const response = await getUserFriendsFull(userId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getAllUsers() {
        try {
            const response = await getAllUsers();
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getAllUsersChats(ids) {
        try {
            const response = await getAllUsersChats(ids);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getUsersFromName(text, mbti) {
        try {
            const response = await getUsersFromName(text, mbti);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async getFriendsAmount(userId) {
        try {
            const response = await getUserFriendsAmount(userId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async createPost(post, postImages) {
        try {
            const response = await createPost(post, postImages);
            return true;
        } catch (e) {
            console.log(e);
        }
    }

    async addFriend(friendId) {
        try {
            const response = await subscribe(friendId);
            return true;
        } catch (e) {
            console.log(e);
        }
    }


    async dellFriend(friendId) {
        try {
            const response = await unSubscribe(friendId);
            return true;
        } catch (e) {
            console.log(e);
        }
    }

    async checkFriend(friendId) {
        try {
            const response = await checkSubscribe(friendId);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async createArticle(userId, articleName, articleBody) {
        try {
            const response = await createNewArticle(userId, articleName, articleBody);
            return true;
        } catch (e) {
            console.log(e);
        }
    }

    async getArticles() {
        const response = await getAllArticles();
        return response.data;
    }

    async getArticle(id) {
        try {
            const response = await getCurrentArticle(id);
            return response.data;
        } catch (e) {
            console.log(e);
        }
    }

    async updateArticle(idArticle, articleName, articleBody) {
        try {
            const response = await updateArticle(idArticle, articleName, articleBody);
            return response.data;
        } catch (e) {
            console.error("Ошибка обновления статьи:", e);
            throw e;
        }
    }

    async updateImageAvatar(newImage) {
        try {
            const response = await updateImageAvatar(newImage);
            return true;
        } catch (e) {
            console.log(e);
        }
    }

    async removeImageAvatar() {
        return await removeImageAvatar();
    }

    async updateImageBanner(newImage, onUploadProgress) {
        return await updateImageBanner(newImage, onUploadProgress);
    }

    async removeImageBanner() {
        return await removeImageBanner();
    }

    async updateUserName(userName, userSurname) {
        await updateUserNickname(userName, userSurname);
        return true;
    }

    async updateUserDesc(userDesc) {
        await updateUserDescription(userDesc);
        return true;
    }

    async updatePassword(userOldPassword, userNewPassword) {
        await updateUserPassword(userOldPassword, userNewPassword);
        return true;
    }

    async updateMbti(mbti) {
        try {
            const response = await updateUserMbti(mbti);
            return response.data;
        } catch (e) {
            console.error("Ошибка обновления MBTI:", e);
            throw e;
        }
    }
}