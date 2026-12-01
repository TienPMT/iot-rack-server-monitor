const API_URL = '/api';

// Port của postJson trong Frontend/login.js. Ném lỗi khi lỗi mạng (caller bắt).
export async function postJson(path, body) {
  const res = await window.fetch(API_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    data = null;
  }
  return { status: res.status, ok: res.ok, data, retryAfter: res.headers?.get?.('Retry-After') ?? null };
}
