import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Context } from "../..";

export default function WikiOwnArticles({ currentArticle }) {
    const { store } = useContext(Context);
    const userId = localStorage.getItem("userId");
    const [articles, setArticles] = useState([]);
    const [status, setStatus] = useState("loading");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!userId) return;
        let active = true;

        const loadArticles = async () => {
            try {
                const previews = await store.getArticles();
                if (!active) return;
                setArticles(previews.filter(article => String(article.idUser) === userId));
                setStatus("ready");
            } catch {
                if (active) setStatus("error");
            }
        };
        loadArticles();
        return () => { active = false; };
    }, [store, userId, attempt]);

    return (
        <section className="wiki__types types wiki__own-articles">
            <h3 className="types__heading">Ваши статьи</h3>
            {userId && status === "loading" && <p className="wiki__own-status" role="status">Загрузка статей…</p>}
            {userId && status === "error" && (
                <div className="wiki__own-status" role="alert">
                    <p>Не удалось загрузить статьи.</p>
                    <button className="wiki__retry" type="button" onClick={() => {
                        setStatus("loading");
                        setAttempt(current => current + 1);
                    }}>Повторить запрос</button>
                </div>
            )}
            {(!userId || (status === "ready" && articles.length === 0)) && (
                <p className="wiki__own-status">У вас пока нет опубликованных статей.</p>
            )}
            {userId && status === "ready" && articles.length > 0 && (
                <ul className="wiki__own-list">
                    {articles.map(article => {
                        const name = String(currentArticle?.idArticle) === String(article.idArticle)
                            ? currentArticle.articleName
                            : article.articleName;
                        const title = name || "Статья без названия";

                        return (
                            <li key={article.idArticle}>
                                <Link to={`/wiki/${article.idArticle}`} className="wiki__own-link" title={title}>
                                    {title}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
