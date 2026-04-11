import { useState, useRef, useCallback } from 'react';
import { resolveFileUrls } from '../api';

interface RetryImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  maxRetry?: number;
  cloudFileId?: string;
}

const MAX_DEFAULT = 3;

const _resolveCache = new Map<string, { url: string; ts: number }>();
const RESOLVE_TTL = 5 * 60 * 1000;

async function resolveCloudUrl(fileId: string, forceRefresh = false): Promise<string | null> {
  if (!forceRefresh) {
    const cached = _resolveCache.get(fileId);
    if (cached && Date.now() - cached.ts < RESOLVE_TTL) return cached.url;
  }

  try {
    const res = await resolveFileUrls([fileId], forceRefresh);
    if (res.success && res.data[fileId]) {
      _resolveCache.set(fileId, { url: res.data[fileId], ts: Date.now() });
      return res.data[fileId];
    }
  } catch (_) {}
  return null;
}

function isCloudUrl(url?: string): boolean {
  return !!url && url.startsWith('cloud://');
}

export default function RetryImage({ maxRetry = MAX_DEFAULT, src, alt, cloudFileId, ...rest }: RetryImageProps) {
  const [displaySrc, setDisplaySrc] = useState(() => isCloudUrl(src) ? '' : src);
  const [failed, setFailed] = useState(false);
  const retryCount = useRef(0);
  const prevSrc = useRef(src);
  const resolving = useRef(false);

  if (src !== prevSrc.current) {
    prevSrc.current = src;
    retryCount.current = 0;
    resolving.current = false;
    if (isCloudUrl(src)) {
      setDisplaySrc('');
      setFailed(false);
    } else {
      if (displaySrc !== src) setDisplaySrc(src);
      setFailed(false);
    }
  }

  if (isCloudUrl(src) && !displaySrc && !failed && !resolving.current) {
    resolving.current = true;
    resolveCloudUrl(src!).then(url => {
      resolving.current = false;
      if (url) {
        setDisplaySrc(url);
      } else {
        setFailed(true);
      }
    });
  }

  const handleError = useCallback(() => {
    const fileId = cloudFileId || (isCloudUrl(prevSrc.current) ? prevSrc.current : '');

    if (fileId && retryCount.current === 0) {
      retryCount.current = 1;
      _resolveCache.delete(fileId);
      resolveCloudUrl(fileId, true).then(url => {
        if (url) {
          setDisplaySrc(url);
          setFailed(false);
        } else {
          setFailed(true);
        }
      });
      return;
    }

    if (retryCount.current >= maxRetry) {
      setFailed(true);
      return;
    }
    retryCount.current++;
    const count = retryCount.current;
    setTimeout(() => {
      if (!displaySrc) { setFailed(true); return; }
      const base = displaySrc.split('&_retry=')[0].split('?_retry=')[0];
      const sep = base.includes('?') ? '&' : '?';
      setDisplaySrc(base + sep + '_retry=' + count + '_' + Date.now());
      setFailed(false);
    }, count * 1500);
  }, [maxRetry, cloudFileId, displaySrc]);

  if (failed || (!displaySrc && !isCloudUrl(src))) {
    return (
      <div
        className={rest.className}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', ...(rest.style || {}) }}
      >
        <span style={{ fontSize: 20, opacity: 0.3 }}>🖼</span>
      </div>
    );
  }

  if (!displaySrc) {
    return (
      <div
        className={rest.className}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', ...(rest.style || {}) }}
      >
        <span style={{ fontSize: 10, opacity: 0.3 }}>⏳</span>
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
