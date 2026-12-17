// Modulo unico de comunicacion con el backend.
// Ninguna otra pantalla debe usar fetch() directamente: todas pasan por aqui.
// Docker y Express exponen /api desde el mismo origen del portal.

const API_ORIGIN = window.API_ORIGIN || "";

const BASE_URL = `${API_ORIGIN}/api`;

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body, params, signal, sameOrigin = false, context, binary = false } = {}) {
  let url = (sameOrigin ? "/api" : BASE_URL) + path;

  if (params) {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
    );
    const queryString = query.toString();
    if (queryString) url += `?${queryString}`;
  }

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const isBlob = typeof Blob !== "undefined" && body instanceof Blob;
  const response = await fetch(url, {
    method,
    headers: {
      ...(body && !isFormData ? { "Content-Type": isBlob ? body.type || "application/octet-stream" : "application/json" } : {}),
      ...(context ? { "X-Alumni-Context": context } : {}),
    },
    body: body ? (isFormData || isBlob ? body : JSON.stringify(body)) : undefined,
    credentials: "include",
    signal,
    ...(sameOrigin ? { cache: "no-store", redirect: "error" } : {}),
  });

  if (binary && response.ok) return response.blob();

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message = (data && data.error) || "Ocurrió un error inesperado. Intenta de nuevo.";
    const err = new ApiError(message, response.status);
    err.details = data?.details || null;
    err.issues = data?.issues || null;
    throw err;
  }

  return data;
}

async function changeSession(path, options) {
  const result = await request(path, options);
  window.dispatchEvent(new Event("alumni:session-change"));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("alumni:session");
    channel.postMessage("changed");
    channel.close();
  }
  return result;
}

const assistantSegments = Object.freeze({ publico: "publico", graduados: "graduado", admin: "admin" });
const api = {
  assistant: {
    tour: (scope, context, id, signal) => request("/asistente/" + assistantSegments[scope] + "/recorridos/" + encodeURIComponent(id),
      { context, signal, sameOrigin: true }),
    tourSignal: (scope, context, id, category) => request("/asistente/" + assistantSegments[scope] + "/recorridos/" + encodeURIComponent(id) + "/senal",
      { context, sameOrigin: true, method: "POST", body: { category } }),
    studio: (suffix, { context, body, method = "GET", signal } = {}) => request("/asistente/studio" + suffix,
      { context, body, method, signal, sameOrigin: true }),
    context: (page, signal) => request("/asistente/contexto", { params: { pantalla: page }, signal, sameOrigin: true }),
    ask: (scope, context, body, signal) => request("/asistente/" + assistantSegments[scope],
      { method: "POST", body, signal, context, sameOrigin: true }),
    attachBanner: (context, id, body, signal) => request("/asistente/admin/banner-imagen/" + encodeURIComponent(id),
      { method: "POST", body, signal, context, sameOrigin: true }),
    certificateBatch: (context, id, operation, body, signal) => request("/asistente/admin/certificados/" + encodeURIComponent(id) + "/" + operation,
      { method: "POST", body, signal, context, sameOrigin: true }),
    progress: (scope, context, id, signal) => request("/asistente/" + assistantSegments[scope] + "/progreso/" + encodeURIComponent(id),
      { context, signal, sameOrigin: true }),
    transcribe: (scope, context, body, signal) => request("/asistente/" + assistantSegments[scope] + "/transcribir",
      { method: "POST", body, signal, context, sameOrigin: true }),
    listen: (scope, context, id, signal) => request("/asistente/" + assistantSegments[scope] + "/escuchar/" + encodeURIComponent(id),
      { method: "POST", context, signal, sameOrigin: true, binary: true }),
    skillFile: (context, id, signal) => request("/asistente/admin/archivos/" + encodeURIComponent(id),
      { signal, context, sameOrigin: true, binary: true }),
    rate: (scope, context, body, signal) => request("/asistente/" + assistantSegments[scope] + "/valoracion",
      { method: "POST", body, signal, context, sameOrigin: true }),
    settle: (context, body, signal) => request("/asistente/acciones/confirmaciones",
      { method: "POST", body, signal, context, sameOrigin: true }),
    agentInventory: (context, signal) => request("/asistente/acciones/inventario", { signal, context, sameOrigin: true }),
    planAction: (context, body, signal) => request("/asistente/acciones/propuestas",
      { method: "POST", body, signal, context, sameOrigin: true }),
    workflow: (context, id, cancel, signal) => request("/asistente/acciones/flujos/" + encodeURIComponent(id) + (cancel ? "/cancelar" : ""),
      { method: cancel ? "POST" : "GET", signal, context, sameOrigin: true }),
    tasks: (context, signal) => request("/asistente/acciones/tareas", { signal, context, sameOrigin: true }),
    reviseTask: (context, id, body, signal) => request("/asistente/acciones/flujos/" + encodeURIComponent(id) + "/revisar",
      { method: "POST", body, signal, context, sameOrigin: true }),
    actionAudit: (context, params, signal) => request("/asistente/acciones/auditoria", { params, signal, context, sameOrigin: true }),
    evaluateAction: (context, fixture, signal) => request("/asistente/acciones/laboratorio-agentes",
      { context, method: "POST", body: { fixture }, signal, sameOrigin: true }),
  },
  auth: {
    register: (payload) => changeSession("/auth/register", { method: "POST", body: payload }),
    login: (payload) => changeSession("/auth/login", { method: "POST", body: payload }),
    logout: () => changeSession("/auth/logout", { method: "POST" }),
    me: () => request("/auth/me"),
    changePassword: (payload) => request("/auth/change-password", { method: "POST", body: payload }),
    requestEmailVerification: () => request("/auth/email-verification/request", { method: "POST" }),
    verifyEmail: (token) => request("/auth/verify-email", { method: "POST", body: { token } }),
    acceptTerms: () => request("/auth/accept-terms", { method: "POST" }),
    requestPasswordReset: (email) => request("/auth/forgot-password", { method: "POST", body: { email } }),
    resetPassword: (payload) => request("/auth/reset-password", { method: "POST", body: payload }),
  },
  notifications: {
    list: (limit = 20) => request("/notifications", { params: { limit } }),
    markRead: (id) => request(`/notifications/${id}/read`, { method: "PATCH" }),
    markAllRead: () => request("/notifications/read-all", { method: "POST" }),
    pushPublicKey: () => request("/notifications/push/public-key", { sameOrigin: true }),
    pushSubscribe: (subscription) => request("/notifications/push/subscribe", { method: "POST", body: { subscription }, sameOrigin: true }),
    pushUnsubscribe: (endpoint) => request("/notifications/push/unsubscribe", { method: "POST", body: { endpoint }, sameOrigin: true }),
    pushTest: () => request("/notifications/push/test", { method: "POST", sameOrigin: true }),
  },
  directory: {
    list: (params) => request("/graduates", { params }),
    getByCode: (code) => request(`/graduates/${encodeURIComponent(code)}`, { sameOrigin: true }),
    getOwnerCv: (code) => request(`/graduates/${encodeURIComponent(code)}/cv`, { sameOrigin: true }),
    recommend: (id, payload) => request(`/graduates/${id}/recommendations`, { method: "POST", body: payload }),
  },
  catalogs: {
    technologies: () => request("/catalogs/technologies"),
    softSkills: () => request("/catalogs/soft-skills"),
    languages: () => request("/catalogs/languages"),
  },
  profile: {
    get: () => request("/me/profile"),
    update: (payload) => request("/me/profile", { method: "PATCH", body: payload }),
    updatePhoto: (formData) => request("/me/profile/photo", { method: "PUT", body: formData }),
    removePhoto: () => request("/me/profile/photo", { method: "DELETE" }),
    setVisibility: (visibility) => request("/me/profile/visibility", { method: "PATCH", body: { visibility } }),
    setTechnologies: (technologyIds) => request("/me/profile/technologies", { method: "PUT", body: { technologyIds } }),
    setSoftSkills: (softSkillIds) => request("/me/profile/soft-skills", { method: "PUT", body: { softSkillIds } }),
    setLanguages: (languages) => request("/me/profile/languages", { method: "PUT", body: { languages } }),
    setProjects: (projects) => request("/me/profile/projects", { method: "PUT", body: { projects } }),
    setExperiences: (experiences) => request("/me/profile/experiences", { method: "PUT", body: { experiences } }),
    uploadCertificateFile: (formData) => request("/me/profile/certificates/file", { method: "POST", body: formData }),
    setCertificates: (certificates) => request("/me/profile/certificates", { method: "PUT", body: { certificates } }),
    requestPublish: () => request("/me/profile/request-publish", { method: "POST" }),
  },
  admin: {
    entities: () => request("/admin/entities"),
    listEntity: (entity, q = "") => request(`/admin/entities/${encodeURIComponent(entity)}`, { params: { q } }),
    createEntity: (entity, data) => request(`/admin/entities/${encodeURIComponent(entity)}`, { method: "POST", body: { data } }),
    updateEntity: (entity, id, changes) => request(`/admin/entities/${encodeURIComponent(entity)}/${encodeURIComponent(id)}`, { method: "PATCH", body: { changes } }),
    setEntityActive: (entity, id, isActive) => request(`/admin/entities/${encodeURIComponent(entity)}/${encodeURIComponent(id)}/active`, { method: "PATCH", body: { isActive } }),
    moderateGraduate: (id, payload) => request(`/admin/graduates/${id}/moderate`, { method: "POST", body: payload }),
  },
  messages: {
    list: (params, signal) => request("/mensajes", { params, signal, sameOrigin: true }),
    open: (graduateId, signal) => request("/mensajes/conversaciones", {
      method: "POST", body: { graduateId }, signal, sameOrigin: true,
    }),
    history: (id, params, signal) => request(`/mensajes/conversaciones/${encodeURIComponent(id)}`, {
      params, signal, sameOrigin: true,
    }),
    send: (id, body, signal) => request(`/mensajes/conversaciones/${encodeURIComponent(id)}`, {
      method: "POST", body, signal, sameOrigin: true,
    }),
    markRead: (id, through, signal) => request(`/mensajes/conversaciones/${encodeURIComponent(id)}/leido`, {
      method: "POST", body: { through }, signal, sameOrigin: true,
    }),
  },
  postgraduate: {
    list: (params) => request("/posgrados", { params }),
    getBySlug: (slugOrId) => request(`/posgrados/${encodeURIComponent(slugOrId)}`),
    create: (payload) => request("/admin/posgrados", { method: "POST", body: payload }),
    update: (id, payload) => request(`/admin/posgrados/${encodeURIComponent(id)}`, { method: "PUT", body: payload }),
    uploadImage: (id, formData) => request(`/admin/posgrados/${encodeURIComponent(id)}/images`, { method: "POST", body: formData }),
    deleteImage: (imageId) => request(`/admin/posgrados/images/${encodeURIComponent(imageId)}`, { method: "DELETE" }),
    notify: (id) => request(`/admin/posgrados/${encodeURIComponent(id)}/notify`, { method: "POST" }),
  },
  voice: {
    submitSuggestion: (payload) => request("/voice/suggestions", { method: "POST", body: payload }),
    listSuggestions: (params) => request("/voice/suggestions", { params }),
    replyToSuggestion: (id, message) => request(`/voice/suggestions/${encodeURIComponent(id)}/reply`, { method: "POST", body: { message } }),
    updateSuggestion: (id, payload) => request(`/voice/suggestions/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),
    getPulse: () => request("/voice/pulse"),
    listProposals: (params) => request("/voice/proposals", { params }),
    getProposal: (id) => request(`/voice/proposals/${encodeURIComponent(id)}`),
    createProposal: (payload) => request("/voice/proposals", { method: "POST", body: payload }),
    updateProposal: (id, payload) => request(`/voice/proposals/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),
    voteProposal: (id) => request(`/voice/proposals/${encodeURIComponent(id)}/vote`, { method: "POST" }),
    getRadiography: () => request("/voice/radiography"),
    getMyEligibility: () => request("/voice/my-eligibility"),
  },
  communityHelp: {
    listRequests: (params) => request("/community-help/requests", { params }),
    getRequest: (id) => request(`/community-help/requests/${encodeURIComponent(id)}`),
    createRequest: (payload) => request("/community-help/requests", { method: "POST", body: payload }),
    createAnswer: (requestId, payload) => request(`/community-help/requests/${encodeURIComponent(requestId)}/answers`, { method: "POST", body: payload }),
    acceptAnswer: (requestId, answerId) => request(`/community-help/requests/${encodeURIComponent(requestId)}/answers/${encodeURIComponent(answerId)}/accept`, { method: "PATCH" }),
  },
};
