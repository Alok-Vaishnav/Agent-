const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch (cause) {
    const error = new Error('Cannot reach the backend. Make sure the backend server is running, then try again.');
    error.isNetworkError = true;
    error.cause = cause;
    throw error;
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const isModelUnavailable = response.status === 503
      && /AI is temporarily unavailable|high demand/i.test(body.message || '');
    const isModelTimeout = response.status === 504
      && /took too long to respond/i.test(body.message || '');
    const hasActionableServerMessage = response.status >= 500
      && typeof body.message === 'string'
      && body.message.trim()
      && body.message !== 'Internal server error';
    const message = isModelUnavailable
      ? 'The AI model is temporarily unavailable due to high demand. Please try again shortly.'
      : isModelTimeout
        ? 'The AI service is taking longer than expected. Please try again.'
        : response.status >= 500
          ? hasActionableServerMessage
            ? body.message
            : 'The backend could not complete the request. Check the backend terminal for details.'
          : body.message || 'The request could not be completed.';
    const error = new Error(message);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}
