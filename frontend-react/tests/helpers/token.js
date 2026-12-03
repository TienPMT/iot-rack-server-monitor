// JWT giả (chỉ phần payload có nghĩa) để frontend đọc userId của phiên hiện tại.
export function fakeToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `h.${body}.s`;
}
