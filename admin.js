import { publishableKey } from "./site-config.js";

const origin = "https://fmntnqsfqzziuysdpafn.supabase.co";
const byId = id => document.getElementById(id);
const login = byId("editor-login");
const linkForm = byId("editor-link");
const mfa = byId("editor-mfa");
const panel = byId("editor-panel");
const editor = byId("editor-content");
const status = byId("editor-status");
const kinds = {
  news: "Notícia", notice: "Comunicado", promotion: "Promoção", campaign: "Campanha",
  document: "Documento", menu: "Menu",
};
const groups = [
  ["Apresentação e identidade", {
    brand_name: "Nome da marca", title: "Título da página", description: "Descrição da página",
    hero_title: "Título principal", hero_text: "Texto de apresentação",
    logo: "Logotipo", banner: "Banner", banner_alt: "Descrição do banner",
    passenger_color: "Cor do Passageiro", driver_color: "Cor do Motorista", accent_color: "Cor dos destaques",
  }],
  ["Navegação e aplicativos", {
    nav_apps: "Menu Aplicativos", nav_coverage: "Menu Cobertura", nav_drivers: "Menu Motoristas",
    nav_contact: "Menu Contato", hero_apps: "Botão de aplicativos", hero_coverage: "Botão de cobertura",
    downloads_title: "Título de aplicativos", passenger_title: "Título do Passageiro",
    passenger_text: "Descrição do Passageiro", passenger_download: "Botão de download do Passageiro",
    driver_title: "Título do Motorista", driver_text: "Descrição do Motorista",
    driver_download: "Botão de download do Motorista",
  }],
  ["Cobertura, atendimento e contatos", {
    coverage_title: "Título da cobertura", services_title: "Título de serviços", services_trips: "Corridas",
    services_programs: "Programas", drivers_title: "Título da seção de motoristas",
    drivers_text: "Texto para motoristas", driver_cta: "Botão para motoristas",
    posts_title: "Título de publicações", contact_title: "Título de contato", partner_label: "Contato para parcerias",
    company: "Identificação da empresa", whatsapp: "WhatsApp com DDI e DDD", email: "E-mail de contato",
    instagram: "Instagram", facebook: "Facebook", youtube: "YouTube",
  }],
  ["Documentos públicos", {
    documents_title: "Título de documentos", privacy: "Política de privacidade", passenger_terms: "Termos do Passageiro",
    driver_terms: "Termos do Motorista", cancellation: "Política de cancelamento", safety: "Segurança",
  }],
];
const longFields = new Set([
  "description", "hero_text", "passenger_text", "driver_text", "services_trips", "services_programs",
  "drivers_text", "privacy", "passenger_terms", "driver_terms", "cancellation", "safety",
]);
let session;
let factors = [];
let emailFlow;
const authReturn = "https://leva-mim-download.chamaichamouchegou.workers.dev/admin.html";
const flowKey = "leva-mim.editor.email-flow";
const flowLifetime = 15 * 60 * 1000;
let revision;
let draft;
let busy = false;
let dirty = false;
const html = (tag, value) => {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  return node;
};

class HttpError extends Error {
  constructor(code, path, details, reason) {
    super(details || "A solicitação não foi concluída.");
    this.code = code;
    this.path = path;
    this.reason = reason;
  }
}

async function request(path, data, { binary = false } = {}) {
  const headers = { apikey: publishableKey };
  if (session) headers.Authorization = "Bearer " + session;
  if (data !== undefined) headers["Content-Type"] = binary ? data.type : "application/json";
  if (binary) headers["x-upsert"] = "false";
  const response = await fetch(origin + path, {
    method: data === undefined ? "GET" : "POST",
    headers, body: data === undefined || binary ? data : JSON.stringify(data),
    credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    const message = path.startsWith("/rest/") && ["40001", "22023"].includes(detail.code) ? detail.message : "";
    throw new HttpError(response.status, path, message, detail.error_code ?? detail.code);
  }
  return response.json();
}

function show(message, error = false) {
  status.textContent = message;
  status.classList.toggle("editor-error", error);
}

function setStage(stage) {
  login.hidden = stage !== "login";
  linkForm.hidden = stage !== "link";
  mfa.hidden = stage !== "mfa";
  panel.hidden = stage !== "panel";
}

function logout() {
  session = null;
  factors = [];
  clearEmailFlow();
  byId("editor-link-value").value = "";
  revision = null;
  draft = null;
  dirty = false;
  byId("editor-password").value = "";
  byId("editor-code").value = "";
  byId("editor-fields").replaceChildren();
  byId("editor-entries").replaceChildren();
  byId("editor-history").replaceChildren();
  setStage("login");
}

async function act(action, message) {
  if (busy) return;
  busy = true;
  document.querySelectorAll(".site-editor button").forEach(button => { button.disabled = true; });
  try {
    await action();
    show(message);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.path.includes("grant_type=password")) {
        logout();
        show("Não foi possível entrar. Confira o e-mail e a senha.", true);
      } else if (error.path.startsWith("/auth/v1/otp")) {
        const message = error.code === 429
          ? "O envio está temporariamente limitado. Aguarde antes de pedir outro link."
          : ["otp_disabled", "user_not_found", "signup_disabled"].includes(error.reason)
            ? "Use o mesmo e-mail cadastrado no ADMIN PRO."
            : "O Supabase recusou o envio do link (HTTP " + error.code + ").";
        show(message, true);
      } else if (error.reason === "otp_expired" || error.reason === "flow_state_expired") {
        show("O link expirou. Volte e solicite um novo.", true);
      } else if (error.path.includes("/factors/")) {
        show("Não foi possível confirmar o código. Confira o autenticador e tente novamente.", true);
      } else if ([401, 403].includes(error.code)) {
        logout();
        show("É necessária uma conta administrativa autorizada com MFA. Entre novamente.", true);
      } else {
        show(error.message, true);
      }
    } else {
      show(error.message || "Não foi possível concluir. Tente novamente.", true);
    }
  } finally {
    busy = false;
    document.querySelectorAll(".site-editor button").forEach(button => { button.disabled = false; });
  }
}

login.addEventListener("submit", event => {
  event.preventDefault();
  if (busy) return;
  const email = byId("editor-email").value.trim();
  const password = byId("editor-password").value;
  byId("editor-password").value = "";
  act(async () => {
    session = (await request("/auth/v1/token?grant_type=password", { email, password })).access_token;
    await prepareMfa();
  }, "Digite o código atual do autenticador.");
});

async function prepareMfa() {
  const user = await request("/auth/v1/user");
  factors = (user.factors ?? []).filter(item =>
    item.factor_type === "totp" && item.status === "verified" && /^[a-f0-9-]{36}$/i.test(item.id));
  if (!factors.length) {
    logout();
    throw new Error("A conta precisa de um autenticador TOTP já cadastrado no ADMIN PRO.");
  }
  const choice = byId("editor-factor");
  choice.replaceChildren(...factors.map((item, index) =>
    new Option(item.friendly_name || "Autenticador " + (index + 1), item.id)));
  byId("editor-factor-row").hidden = factors.length < 2;
  setStage("mfa");
  byId("editor-code").focus();
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function clearEmailFlow() {
  emailFlow = null;
  localStorage.removeItem(flowKey);
}

async function exchangeCode(code, verifier) {
  const verified = await request("/auth/v1/token?grant_type=pkce", {
    auth_code: code, code_verifier: verifier,
  });
  session = verified.access_token;
  if (typeof session !== "string" || !session) throw new Error("O Supabase não retornou uma sessão.");
  clearEmailFlow();
  await prepareMfa();
}

byId("editor-email-link").addEventListener("click", () => {
  const emailInput = byId("editor-email");
  if (!emailInput.reportValidity()) return;
  act(async () => {
    const email = emailInput.value.trim();
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    localStorage.setItem(flowKey, JSON.stringify({ verifier, expiresAt: Date.now() + flowLifetime }));
    try {
      await request("/auth/v1/otp?redirect_to=" + encodeURIComponent(authReturn), {
        email, create_user: false, code_challenge: base64Url(new Uint8Array(digest)), code_challenge_method: "s256",
      });
    } catch (error) {
      clearEmailFlow();
      throw error;
    }
    emailFlow = { email, verifier };
    byId("editor-password").value = "";
    setStage("link");
    byId("editor-link-value").focus();
  }, "Pedido aceito pelo Supabase. Abra o link mais recente no mesmo navegador.");
});

linkForm.addEventListener("submit", event => {
  event.preventDefault();
  if (busy || !emailFlow) return;
  const value = byId("editor-link-value").value.trim();
  byId("editor-link-value").value = "";
  act(async () => {
    const flow = emailFlow;
    if (/^\d{6}$/.test(value)) {
      const verified = await request("/auth/v1/verify", { email: flow.email, token: value, type: "email" });
      session = verified.access_token;
      if (typeof session !== "string" || !session) throw new Error("O Supabase não retornou uma sessão.");
      clearEmailFlow();
      await prepareMfa();
      return;
    }
    let url;
    try { url = new URL(value); } catch { throw new Error("Cole o endereço completo da página de retorno."); }
    if (url.origin + url.pathname !== authReturn || url.username || url.password) {
      throw new Error("Use o endereço da página administrativa oficial do LEVA-MIM.");
    }
    const code = url.searchParams.get("code");
    if (!code) throw new Error("Esse retorno não contém o código de acesso. Solicite outro link.");
    await exchangeCode(code, flow.verifier);
  }, "Digite o código atual do autenticador.");
});

function resumeEmailLink() {
  const returned = new URL(window.location.href);
  const code = returned.searchParams.get("code");
  const error = returned.searchParams.get("error_code") ?? returned.searchParams.get("error");
  if (!code && !error) return;
  window.history.replaceState(null, "", returned.pathname);
  let flow;
  try { flow = JSON.parse(localStorage.getItem(flowKey)); } catch { clearEmailFlow(); }
  if (error || !flow || !/^[A-Za-z0-9_-]{43}$/.test(flow.verifier) || flow.expiresAt <= Date.now()) {
    clearEmailFlow();
    show("Solicite um novo link e abra-o no mesmo navegador usado para pedi-lo.", true);
    return;
  }
  act(() => exchangeCode(code, flow.verifier), "Digite o código atual do autenticador.");
}

byId("editor-link-cancel").addEventListener("click", () => { logout(); show(""); });

mfa.addEventListener("submit", event => {
  event.preventDefault();
  if (busy) return;
  const code = byId("editor-code").value;
  byId("editor-code").value = "";
  act(async () => {
    const factor = byId("editor-factor").value;
    if (!factors.some(item => item.id === factor)) throw new Error("Escolha um autenticador válido.");
    const path = "/auth/v1/factors/" + factor;
    const { id } = await request(path + "/challenge", {});
    session = (await request(path + "/verify", { challenge_id: id, code })).access_token;
    const canManage = await request("/rest/v1/rpc/leva_site_can_manage", {});
    if (canManage !== true) {
      logout();
      throw new Error("Esta conta não tem permissão para editar o site.");
    }
    await manage("read");
    setStage("panel");
  }, "Editor administrativo aberto.");
});

byId("editor-cancel").addEventListener("click", () => { logout(); show(""); });
byId("editor-exit").addEventListener("click", () => { logout(); show("Sessão encerrada."); });
byId("editor-reload").addEventListener("click", () => {
  if (!dirty || confirm("Descartar as alterações locais e carregar a revisão mais recente?")) {
    act(() => manage("read"), "Revisão atualizada.");
  }
});

function field(labelText, { value = "", options, type = "text", max = 8000, onInput }) {
  const label = html("label", labelText);
  const input = html(options ? "select" : type === "textarea" ? "textarea" : "input");
  if (options) {
    for (const [key, title] of Object.entries(options)) input.add(new Option(title, key));
  } else if (type !== "textarea") {
    input.type = type;
  }
  input.value = value;
  input.maxLength = max;
  input.addEventListener("input", () => {
    onInput(input.value);
    dirty = true;
  });
  label.append(input);
  return label;
}

function colorField(label, value, update) {
  const box = html("div");
  const color = field(label, {
    value: /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : "#352991",
    type: "color",
    onInput: next => {
      update(next);
      advanced.querySelector("input").value = next;
    },
  });
  const advanced = html("details");
  advanced.append(html("summary", "Hexadecimal e restauração"));
  advanced.append(field("Código", { value, max: 7, onInput: next => {
    update(next);
    if (/^#[0-9a-f]{6}$/i.test(next)) color.querySelector("input").value = next;
  }}));
  advanced.append(button("Restaurar cor padrão", () => {
    update("");
    dirty = true;
    advanced.querySelector("input").value = "";
    color.querySelector("input").value = "#352991";
  }));
  box.append(color, advanced);
  return box;
}

function uploadField(labelText, value, imagesOnly, onInput) {
  const box = field(labelText, { value, onInput, max: 41 });
  const name = box.querySelector("input");
  const picker = html("input");
  picker.type = "file";
  picker.accept = "image/png,image/jpeg,image/webp" + (imagesOnly ? "" : ",video/mp4");
  picker.setAttribute("aria-label", "Enviar " + labelText.toLowerCase());
  picker.addEventListener("change", () => {
    const file = picker.files[0];
    picker.value = "";
    if (!file) return;
    act(async () => {
      const extensions = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "video/mp4": "mp4" };
      const extension = extensions[file.type];
      if (!extension || (imagesOnly && extension === "mp4") || !file.size || file.size > 15 * 1024 * 1024) {
        throw new Error("Escolha um arquivo no formato indicado de até 15 MB.");
      }
      const path = crypto.randomUUID() + "." + extension;
      await request("/storage/v1/object/leva-site-media/" + path, file, { binary: true });
      name.value = path;
      onInput(path);
      dirty = true;
    }, "Arquivo enviado. Salve o rascunho ou publique para associá-lo ao site.");
  });
  box.append(picker);
  return box;
}

function button(label, action, classes = "button editor-light") {
  const item = html("button", label);
  item.className = classes;
  item.type = "button";
  item.addEventListener("click", action);
  return item;
}

function renderFields() {
  byId("editor-fields").replaceChildren(...groups.map(([title, labels]) => {
    const section = html("details");
    section.className = "card editor-section";
    section.append(html("summary", title));
    const grid = html("div");
    grid.className = "editor-grid";
    for (const [key, label] of Object.entries(labels)) {
      const value = draft.fields[key];
      const update = next => { if (next) draft.fields[key] = next; else delete draft.fields[key]; };
      if (key === "logo" || key === "banner") {
        grid.append(uploadField(label, value, true, update));
      } else if (key.endsWith("_color")) {
        grid.append(colorField(label, value, update));
      } else {
        grid.append(field(label, { value: value ?? "", type: longFields.has(key) ? "textarea" : "text", onInput: update }));
      }
    }
    section.append(grid);
    return section;
  }));
}

function renderEntries() {
  byId("editor-entries").replaceChildren(...draft.entries.map((entry, index) => {
    const card = html("details");
    card.className = "editor-entry";
    card.open = !entry.title;
    const heading = html("summary", entry.title || "Novo item");
    const grid = html("div");
    grid.className = "editor-grid";
    const update = (key, value) => { if (value) entry[key] = value; else delete entry[key]; };
    const inputs = [
      ["kind", "Tipo", 40, kinds], ["title", "Título", 160], ["body", "Texto", 8000],
      ["url", "Link HTTPS ou âncora", 1000], ["alt", "Descrição da mídia", 280],
    ];
    for (const [key, label, max, options] of inputs) {
      grid.append(field(label, {
        value: entry[key], type: key === "body" ? "textarea" : "text", options, max,
        onInput: value => {
          update(key, value);
          if (key === "title") heading.textContent = value || "Novo item";
        },
      }));
    }
    grid.append(uploadField("Foto ou vídeo", entry.media, false, value => update("media", value)));
    card.append(heading, grid, button("Excluir item do rascunho", () => {
      draft.entries.splice(index, 1);
      dirty = true;
      renderEntries();
      show("Item removido do rascunho. Publique para atualizar o site.");
    }));
    return card;
  }));
}

byId("editor-add").addEventListener("click", () => {
  if (draft.entries.length >= 60) return show("Este site comporta até 60 itens por revisão.", true);
  draft.entries.unshift({ id: crypto.randomUUID(), kind: "news", title: "" });
  dirty = true;
  renderEntries();
  byId("editor-entries").querySelector("input")?.focus();
});

function renderHistory(items, active) {
  byId("editor-history").replaceChildren(...items.map(item => {
    const row = html("div");
    row.className = "editor-history-row";
    const date = new Date(item.effective_at ?? item.created_at);
    const state = item.withdrawn_at ? "Retirada" : item.id === active ? "No ar"
      : !item.effective_at ? "Rascunho" : date > new Date() ? "Agendada" : "Publicada";
    row.append(html("p", state + " · " + date.toLocaleString("pt-BR")));
    row.append(button("Restaurar para rascunho", () => {
      if (dirty && !confirm("Substituir as alterações locais por esta revisão?")) return;
      act(() => manage("restore", { p_revision: item.id }), "Revisão restaurada como rascunho.");
    }));
    if (item.effective_at && !item.withdrawn_at) {
      row.append(button("Retirar publicação", () => {
        if (confirm("Retirar esta revisão publicada ou agendada?")) {
          act(() => manage("withdraw", { p_revision: item.id }), "Revisão retirada.");
        }
      }));
    }
    return row;
  }));
}

async function manage(action, extra = {}) {
  const requestBody = { p_action: action, ...extra };
  if (action !== "read") requestBody.p_base = revision;
  const record = await request("/rest/v1/rpc/leva_site_manage", requestBody);
  revision = record.base;
  draft = record.draft;
  dirty = false;
  renderFields();
  renderEntries();
  renderHistory(record.history, record.active);
}

const confirmations = {
  save: "Rascunho salvo.",
  publish: "Revisão publicada no site.",
  schedule: "Publicação agendada.",
};
editor.addEventListener("submit", event => event.preventDefault());
for (const control of editor.querySelectorAll("[data-save]")) {
  control.addEventListener("click", () => {
    const action = control.dataset.save;
    if (!editor.reportValidity()) return;
    if (draft.entries.some(entry => !entry.title?.trim() || (entry.kind === "menu" && !entry.url))) {
      return show("Informe o título de cada item e o link de cada menu.", true);
    }
    const data = { p_manifest: draft };
    if (action === "schedule") {
      const date = new Date(byId("editor-date").value);
      if (!Number.isFinite(date.valueOf()) || date <= new Date()) return show("Escolha uma data e hora futuras.", true);
      data.p_effective_at = date.toISOString();
    }
    act(() => manage(action, data), confirmations[action]);
  });
}

if (location.origin === "https://chamaichamouchegou-blip.github.io") {
  setStage("redirect");
  location.replace(authReturn);
} else {
  resumeEmailLink();
}
