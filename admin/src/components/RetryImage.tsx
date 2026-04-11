import { useState, useRef, useCallback } from 'react';

interface RetryImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  maxRetry?: number;
}

const MAX_DEFAULT = 3;

function isCloudUrl(url?: string): boolean {
  return !!url && url.startsWith('cloud://');
}

export default function RetryImage({ maxRetry = MAX_DEFAULT, src, alt, ...rest }: RetryImageProps) {
  const [displaySrc, setDisplaySrc] = useState(src);
  const [failed, setFailed] = useState(() => isCloudUrl(src));
  const retryCount = useRef(0);
  const prevSrc = useRef(src);

  if (src !== prevSrc.current) {
    prevSrc.current = src;
    retryCount.current = 0;
    if (displaySrc !== src) setDisplaySrc(src);
    setFailed(isCloudUrl(src));
  }

  const handleError = useCallback(() => {
    if (isCloudUrl(prevSrc.current)) {
      setFailed(true);
      return;
    }
    if (retryCount.current >= maxRetry) {
      setFailed(true);
      return;
    }
    retryCount.current++;
    const count = retryCount.current;
    const delay = count * 1500;
    setTimeout(() => {
      if (!prevSrc.current) return;
      const base = prevSrc.current.split('&_retry=')[0].split('?_retry=')[0];
      const sep = base.includes('?') ? '&' : '?';
      setDisplaySrc(base + sep + '_retry=' + count + '_' + Date.now());
      setFailed(false);
    }, delay);
  }, [maxRetry]);

  if (failed) {
    return (
      <div
        className={rest.className}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', ...(rest.style || {}) }}
      >
        <span style={{ fontSize: 20, opacity: 0.3 }}>🖼</span>
      </div>
    );
  }

  return (
    <img
      {...rest}
      src={displaySrc}
      alt={alt || ''}
      onError={handleError}
    />
  );
}
