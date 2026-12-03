const base = "/api/certificate-studio/admin";

export async function studioRequest(path, { method = "GET", body } = {}) {
  const headers = {};
  if (method !== "GET") headers["X-Certificate-Studio"] = "1";
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(base + path, { method, headers, body, credentials: "same-origin" });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "No se pudo completar la solicitud.");
  return result;
}

export const assetUrl = (id) => `${base}/assets/${encodeURIComponent(id)}`;
