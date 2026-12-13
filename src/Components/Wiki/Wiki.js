import React, { useCallback, useContext, useEffect, useState } from "react";
import './Wiki.css';
import { ReactComponent as CreateIcon } from './img/create_atricle.svg';
import { useNavigate } from 'react-router-dom';
import { Context } from '../..';
import WikiMiniArticle from "./WikiMiniArticle";

const MBTI_TYPES = [
    "INFJ", "INFP", "ENFP", "ENFJ", "INTJ", "INTP", "ENTP", "ENTJ",
    "ISTJ", "ISTP", "ESTP", "ESTJ", "ISFJ", "ISFP", "ESFP", "ESFJ",
];

function Wiki() {

    const navigate = useNavigate();

    const {store} = useContext(Context);

    const [articles, setArticles] = useState([]);
    const [selectedType, setSelectedType] = useState(null);
    const [hasLoadError, setHasLoadError] = useState(false);

    const [isLoading, setIsLoading] = useState(true);

    const toCreateArticle = async () => {
        navigate("/wiki/create");
      };

    const fetchArticles = useCallback(async () => {
        setIsLoading(true);
        setHasLoadError(false);

        try {
            const articlesDownload = await store.getArticles();
            if (!Array.isArray(articlesDownload)) {
                throw new TypeError("Expected articles response to be an array");
            }
            setArticles(articlesDownload);
        } catch (error) {
            console.error("Failed to fetch articles:", error);
            setHasLoadError(true);
        } finally {
            setIsLoading(false);
        }
    }, [store]);

    useEffect(() => {
        fetchArticles();
    }, [fetchArticles]);

    const typeMention = selectedType
        ? new RegExp(`(?:^|[^\\p{L}\\p{N}_])${selectedType}(?=$|[^\\p{L}\\p{N}_])`, "iu")
        : null;
    const visibleArticleIds = typeMention
        ? new Set(articles.filter(({ articleName, annotation }) =>
            typeMention.test(articleName ?? "") || typeMention.test(annotation ?? ""))
            .map(article => article.idArticle))
        : null;
    const visibleCount = visibleArticleIds?.size ?? articles.length;

    return (
        <div className="wiki">
           <div className="wiki__wrapper">
                <section className="wiki__main">
                    <h1 className="wiki__heading">ВИКИ «Cogni» <span className="wiki__icon" onClick={(e) => toCreateArticle()}><CreateIcon/></span></h1>
                    <div className="wiki__posts">
                        <h2 className="wiki__posts--heading">Публикации</h2>
                        <ul id="wiki-publications" className={`wiki__list${visibleCount === 0 ? " wiki__list--empty" : ""}`}>
                            {articles.map(article => (
                                <WikiMiniArticle
                                    key={article.idArticle}
                                    article={article}
                                    hidden={visibleArticleIds !== null && !visibleArticleIds.has(article.idArticle)}
                                />
                            ))}
                        </ul>
                        {isLoading && <p className="wiki__status" role="status">Загрузка публикаций...</p>}
                        {hasLoadError && (
                            <div className="wiki__status" role="alert">
                                <p>Произошла техническая ошибка</p>
                                <button className="wiki__retry" type="button" onClick={fetchArticles}>
                                    Повторить запрос
                                </button>
                            </div>
                        )}
                        {!isLoading && !hasLoadError && visibleCount === 0 && (
                            <p className="wiki__status" role="status">
                                {selectedType && articles.length > 0
                                    ? `Нет публикаций с упоминанием ${selectedType}.`
                                    : "Пока нет публикаций."}
                            </p>
                        )}
                    </div>
                </section>

                <section className="wiki__types types" aria-labelledby="wiki-types-heading">
                    <h3 className="types__heading" id="wiki-types-heading">Типы личности</h3>
                    <p className="types__hint">По заголовкам и аннотациям</p>
                    <ul className="types__list">
                        {MBTI_TYPES.map(type => (
                            <li key={type}>
                                <button
                                    type="button"
                                    className="types__item types__filter"
                                    aria-controls="wiki-publications"
                                    aria-pressed={selectedType === type}
                                    onClick={() => setSelectedType(current => current === type ? null : type)}
                                >
                                    {type}
                                </button>
                            </li>
                        ))}
                    </ul>
                    {selectedType && (
                        <button className="types__reset" type="button" onClick={() => setSelectedType(null)}>
                            Сбросить фильтр
                        </button>
                    )}
                </section>
           </div>
        </div>
    );
};

export default Wiki;
