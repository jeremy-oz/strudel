export const logKey = 'strudel.log';

let debounce = 1000,
  lastMessage,
  lastTime;
const errorListeners = new Set();

export function addErrorListener(fn) {
  errorListeners.add(fn);
  return () => errorListeners.delete(fn);
}

export function removeErrorListener(fn) {
  errorListeners.delete(fn);
}

export function setErrorListener(fn) {
  errorListeners.clear();
  if (fn) {
    errorListeners.add(fn);
  }
}

export function errorLogger(e, origin = 'cyclist') {
  if (process.env.NODE_ENV === 'development') {
    console.error(e);
  }
  const message = e?.message || String(e);
  logger(`[${origin}] error: ${message}`, 'error', { error: e, origin });
  if (errorListeners.size) {
    for (const listener of errorListeners) {
      try {
        listener(e, { origin });
      } catch (err) {
        console.error(err);
      }
    }
  }
}

export function logger(message, type, data = {}) {
  let t = performance.now();
  if (lastMessage === message && t - lastTime < debounce) {
    return;
  }
  lastMessage = message;
  lastTime = t;
  console.log(`%c${message}`, 'background-color: black;color:white;border-radius:15px');
  if (typeof document !== 'undefined' && typeof CustomEvent !== 'undefined') {
    document.dispatchEvent(
      new CustomEvent(logKey, {
        detail: {
          message,
          type,
          data,
        },
      }),
    );
  }
}

logger.key = logKey;
