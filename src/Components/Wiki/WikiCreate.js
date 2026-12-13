import React, { useContext, useState } from "react";
import './Wiki.css';
import { Context } from '../..';
import { ReactComponent as EditIcon } from './img/edit_article.svg';
import { useNavigate } from "react-router-dom";
import ArticlePreviewInput from "./ArticlePreviewInput";
import ArticleBodyEditor from "./ArticleBodyEditor";
import WikiOwnArticles from "./WikiOwnArticles";
import { articleBodyIsTooLarge, articleBodyText } from "./articleBody";

function WikiCreate() {

    const navigate = useNavigate();

    const {store} = useContext(Context);

    const [articleHeading, setArticleHeading] = useState("");
    const [articleText, setArticleText] = useState('');
    const [annotation, setAnnotation] = useState("");
    const [previewFile, setPreviewFile] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    const onSubmitArticle = async (event) => {
        event.preventDefault();
        if (isSaving) return;
        const plainText = articleBodyText(articleText).trim();
        if (!articleHeading.trim() || !plainText) {
            setError("Название и текст статьи не могут быть пустыми");
            return;
        }
        if (articleBodyIsTooLarge(articleText)) {
            setError("Текст с изображениями слишком большой. Уменьшите размер изображений.");
            return;
        }

        setError("");
        setIsSaving(true);
        try {
            const userId = localStorage.getItem('userId');
            await store.createArticle(userId, articleHeading, articleText, {
                annotation: annotation.trim() || plainText.slice(0, 150),
                articlePreviewFile: previewFile,
            });
            navigate("/wiki");
        } catch (error) {
            const message = error.response?.data;
            setError(typeof message === "string" && message.trim()
                ? message
                : "Не удалось опубликовать статью. Попробуйте ещё раз.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="wiki">
           <div className="wiki__wrapper">
                <section className="wiki__main">
                    <h1 className="wiki__heading">ВИКИ «Cogni» <span className="wiki__icon"><EditIcon/></span></h1>
                    <form onSubmit={onSubmitArticle} className="wiki__write">
                        <input value={articleHeading} onChange={(e) => setArticleHeading(e.target.value)} className="new-article__heading" placeholder="Название статьи" disabled={isSaving}/>
                        <label className="wiki__annotation-field">
                            Аннотация
                            <textarea
                                value={annotation}
                                onChange={event => setAnnotation(event.target.value)}
                                placeholder="При пустом поле аннотация формируется из начала статьи"
                                disabled={isSaving}
                            />
                        </label>
                        <ArticlePreviewInput file={previewFile} onChange={setPreviewFile} disabled={isSaving} />
                        <ArticleBodyEditor value={articleText} onChange={setArticleText} disabled={isSaving} />
                        {error && <p className="wiki__edit-error" role="alert">{error}</p>}
                        <button type="submit" className="wiki__create-button" disabled={isSaving}>
                            {isSaving ? "Публикация..." : "Опубликовать"}
                        </button>
                    </form>
                </section>

                <WikiOwnArticles />
           </div>
        </div>
    );
};

export default WikiCreate;

