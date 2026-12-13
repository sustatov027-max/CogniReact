import React, { useEffect, useRef, useState } from "react";
import ArticleCover from "./ArticleCover";

export default function ArticlePreviewInput({ file, onChange, currentPreview, disabled }) {
    const input = useRef(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (!file) {
            setPreviewUrl("");
            return;
        }

        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const selectFile = (event) => {
        const selectedFile = event.currentTarget.files[0];
        event.currentTarget.value = "";
        if (!selectedFile) return;

        if (!selectedFile.size || (selectedFile.type && !selectedFile.type.startsWith("image/"))) {
            setError("Выберите непустой файл изображения.");
            return;
        }

        setError("");
        onChange(selectedFile);
    };

    const imageUrl = file ? previewUrl : currentPreview;

    return (
        <div className="wiki__preview-field">
            <p className="wiki__preview-label">Обложка статьи</p>
            {imageUrl && <ArticleCover className="wiki__preview-image" src={imageUrl} alt="Обложка статьи" />}
            <input ref={input} aria-label="Файл обложки статьи" type="file" accept="image/*" onChange={selectFile} disabled={disabled} hidden />
            <div className="wiki__preview-actions">
                <button type="button" disabled={disabled} onClick={() => input.current.click()}>
                    {file || currentPreview ? "Заменить обложку" : "Добавить обложку"}
                </button>
                {file && (
                    <button type="button" disabled={disabled} onClick={() => {
                        setError("");
                        onChange(null);
                    }}>
                        {currentPreview ? "Отменить замену обложки" : "Убрать обложку"}
                    </button>
                )}
            </div>
            {error && <p className="wiki__edit-error" role="alert">{error}</p>}
        </div>
    );
}
