import React, { useState } from "react";
import defaultCover from "../Settings/img/banner-placeholder.png";

export default function ArticleCover({ src, className, alt = "" }) {
    const [failedSource, setFailedSource] = useState(null);
    const hasCover = Boolean(src && src !== failedSource);

    return (
        <img
            src={hasCover ? src : defaultCover}
            className={className}
            alt={alt}
            onError={hasCover ? () => setFailedSource(src) : undefined}
        />
    );
}
