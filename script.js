/* =========================================================
   The Maks — Family Hub
   Pure HTML/CSS/JS. Data stored in localStorage.
   ========================================================= */

/* ---------- CONFIG: fixed starting accounts ---------- */
const DEFAULT_USERS = [
  { name: "Mom",  role: "parent", password: "mom123" },
  { name: "Dad",  role: "parent", password: "dad123" },
  { name: "Mika", role: "kid",    password: "730950mm" },
  { name: "Mila", role: "kid",    password: "monkeyPig" }
];

const STORAGE_KEYS = {
  users: "maks_users",
  tasks: "maks_tasks",
  requests: "maks_requests",
  messages: "maks_messages",
  notifications: "maks_notifications",
  currentUser: "maks_current_user"
};

/* ---------- STATE ---------- */
let state = {
  users: [],
  tasks: [],
  requests: [],
  messages: [],
  notifications: [],
  currentUser: null
};

/* ---------- HELPERS ---------- */
function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function now() {
  return Date.now();
}
function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString([], {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });
}
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

/* ---------- INIT DATA ---------- */
function initData() {
  state.users = load(STORAGE_KEYS.users, null);
  if (!state.users) {
    // First run: seed default users with ids
    state.users = DEFAULT_USERS.map(u => ({ id: uid(), ...u }));
    save(STORAGE_KEYS.users, state.users);
  }
  state.tasks = load(STORAGE_KEYS.tasks, []);
  state.requests = load(STORAGE_KEYS.requests, []);
  state.messages = load(STORAGE_KEYS.messages, []);
  state.notifications = load(STORAGE_KEYS.notifications, []);
  state.currentUser = load(STORAGE_KEYS.currentUser, null);
}

/* ---------- PERSIST ---------- */
function saveAll() {
  save(STORAGE_KEYS.users, state.users);
  save(STORAGE_KEYS.tasks, state.tasks);
  save(STORAGE_KEYS.requests, state.requests);
  save(STORAGE_KEYS.messages, state.messages);
  save(STORAGE_KEYS.notifications, state.notifications);
  save(STORAGE_KEYS.currentUser, state.currentUser);
}

/* ---------- NOTIFICATIONS ---------- */
function pushNotification(userId, text) {
  state.notifications.push({
    id: uid(),
    userId,
    text,
    ts: now(),
    read: false
  });
  save(STORAGE_KEYS.notifications, state.notifications);
}
function notifyRole(role, text, excludeUserId) {
  state.users
    .filter(u => u.role === role && u.id !== excludeUserId)
    .forEach(u => pushNotification(u.id, text));
}

/* =========================================================
   LOGIN / ACCOUNT
   ========================================================= */
const loginScreen = document.getElementById("login-screen");
const createScreen = document.getElementById("create-screen");
const appScreen = document.getElementById("app-screen");

function showScreen(name) {
  loginScreen.classList.remove("active");
  createScreen.classList.remove("active");
  appScreen.classList.remove("active");
  if (name === "login") loginScreen.classList.add("active");
  if (name === "create") createScreen.classList.add("active");
  if (name === "app") appScreen.classList.add("active");
}

function populateLoginUsers() {
  const sel = document.getElementById("login-user");
  sel.innerHTML = "";
  state.users.forEach(u => {
    const opt = document.createElement("option");
    opt.value = u.id;
    opt.textContent = `${u.name} (${u.role})`;
    sel.appendChild(opt);
  });
}

document.getElementById("show-create-btn").addEventListener("click", () => {
  showScreen("create");
});
document.getElementById("back-to-login-btn").addEventListener("click", () => {
  document.getElementById("create-error").textContent = "";
  showScreen("login");
});

document.getElementById("login-btn").addEventListener("click", () => {
  const userId = document.getElementById("login-user").value;
  const pass = document.getElementById("login-pass").value;
  const err = document.getElementById("login-error");
  const user = state.users.find(u => u.id === userId);

  if (!user) {
    err.textContent = "Please pick a user.";
    return;
  }
  if (user.password !== pass) {
    err.textContent = "Wrong password. Try again!";
    return;
  }
  err.textContent = "";
  state.currentUser = user.id;
  save(STORAGE_KEYS.currentUser, state.currentUser);
  document.getElementById("login-pass").value = "";
  enterApp();
});

document.getElementById("create-btn").addEventListener("click", () => {
  const name = document.getElementById("new-name").value.trim();
  const role = document.getElementById("new-role").value;
  const pass = document.getElementById("new-pass").value;
  const err = document.getElementById("create-error");

  if (!name) {
    err.textContent = "Please enter a name.";
    return;
  }
  if (!pass) {
    err.textContent = "Please choose a password.";
    return;
  }
  if (state.users.some(u => u.name.toLowerCase() === name.toLowerCase())) {
    err.textContent = "That name is already taken.";
    return;
  }
  const newUser = { id: uid(), name, role, password: pass };
  state.users.push(newUser);
  save(STORAGE_KEYS.users, state.users);
  populateLoginUsers();
  document.getElementById("new-name").value = "";
  document.getElementById("new-pass").value = "";
  err.textContent = "";
  document.getElementById("login-user").value = newUser.id;
  showScreen("login");
  toast(`Account created for ${name}!`);
});

document.getElementById("logout-btn").addEventListener("click", () => {
  state.currentUser = null;
  save(STORAGE_KEYS.currentUser, null);
  populateLoginUsers();
  showScreen("login");
});

/* ---------- CURRENT USER ---------- */
function currentUser() {
  return state.users.find(u => u.id === state.currentUser) || null;
}
function isParent() {
  const u = currentUser();
  return u && u.role === "parent";
}

/* =========================================================
   ENTER APP
   ========================================================= */
function enterApp() {
  showScreen("app");
  const u = currentUser();
  if (!u) return;
  document.getElementById("welcome-text").textContent = `Hi, ${u.name}!`;
  // Reset to dashboard tab
  switchTab("dashboard");
  renderAll();
}

/* =========================================================
   TABS
   ========================================================= */
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

function switchTab(name) {
  document.querySelectorAll(".tab").forEach(t => {
    t.classList.toggle("active", t.dataset.tab === name);
  });
  document.querySelectorAll(".tab-panel").forEach(p => {
    p.classList.toggle("active", p.id === `tab-${name}`);
  });
}

/* =========================================================
   RENDER ALL
   ========================================================= */
function renderAll() {
  renderNotifications();
  renderDashboard();
  renderTasks();
  renderRequests();
  renderMessages();
}

/* =========================================================
   NOTIFICATIONS UI
   ========================================================= */
const notifBtn = document.getElementById("notif-btn");
const notifBadge = document.getElementById("notif-badge");
const notifPanel = document.getElementById("notif-panel");

notifBtn.addEventListener("click", () => {
  notifPanel.classList.toggle("hidden");
  // Mark all as read when opening
  if (!notifPanel.classList.contains("hidden")) {
    state.notifications
      .filter(n => n.userId === state.currentUser && !n.read)
      .forEach(n => (n.read = true));
    save(STORAGE_KEYS.notifications, state.notifications);
    renderNotifications();
  }
});

function renderNotifications() {
  const mine = state.notifications
    .filter(n => n.userId === state.currentUser)
    .sort((a, b) => b.ts - a.ts);

  const unread = mine.filter(n => !n.read).length;
  if (unread > 0) {
    notifBadge.textContent = unread > 9 ? "9+" : unread;
    notifBadge.classList.remove("hidden");
  } else {
    notifBadge.classList.add("hidden");
  }

  if (mine.length === 0) {
    notifPanel.innerHTML = `<div class="notif-empty">No notifications yet.</div>`;
    return;
  }
  notifPanel.innerHTML = mine
    .map(
      n => `
      <div class="notif-item">
        ${escapeHtml(n.text)}
        <span class="time">${formatTime(n.ts)}</span>
      </div>`
    )
    .join("");
}

/* =========================================================
   DASHBOARD
   ========================================================= */
function renderDashboard() {
  const u = currentUser();
  const el = document.getElementById("dashboard-content");
  if (!u) return;

  if (u.role === "parent") {
    el.innerHTML = renderParentDashboard();
  } else {
    el.innerHTML = renderKidDashboard(u);
  }
}

function renderParentDashboard() {
  const pendingRequests = state.requests
    .filter(r => r.status === "pending")
    .sort((a, b) => b.ts - a.ts);
  const activeTasks = state.tasks
    .filter(t => !t.done)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  return `
    <div class="dash-section">
      <h3>📥 Pending Requests (${pendingRequests.length})</h3>
      ${
        pendingRequests.length === 0
          ? `<div class="empty">No pending requests right now.</div>`
          : pendingRequests.map(renderRequestCard).join("")
      }
    </div>
    <div class="dash-section">
      <h3>📋 Active Tasks (${activeTasks.length})</h3>
      ${
        activeTasks.length === 0
          ? `<div class="empty">No active tasks. Add one in the Tasks tab.</div>`
          : activeTasks.map(renderTaskCard).join("")
      }
    </div>
  `;
}

function renderKidDashboard(user) {
  const myTasks = state.tasks
    .filter(t => !t.done && (t.assignedTo === user.id || t.assignedTo === "both"))
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const myRequests = state.requests
    .filter(r => r.kidId === user.id)
    .sort((a, b) => b.ts - a.ts);

  return `
    <div class="dash-section">
      <h3>✅ My Tasks (${myTasks.length})</h3>
      ${
        myTasks.length === 0
          ? `<div class="empty">No tasks for you right now. Enjoy!</div>`
          : myTasks.map(renderTaskCard).join("")
      }
    </div>
    <div class="dash-section">
      <h3>🙋 My Requests</h3>
      ${
        myRequests.length === 0
          ? `<div class="empty">You haven't asked for anything yet.</div>`
          : myRequests.map(renderRequestCard).join("")
      }
    </div>
  `;
}

/* =========================================================
   TASKS
   ========================================================= */
function renderTasks() {
  const formWrap = document.getElementById("task-form-wrap");
  const listEl = document.getElementById("tasks-list");
  const completedEl = document.getElementById("completed-list");
  const u = currentUser();
  if (!u) return;

  // Only parents can create tasks
  if (u.role === "parent") {
    formWrap.innerHTML = renderTaskForm();
    bindTaskForm();
  } else {
    formWrap.innerHTML = "";
  }

  // Visible tasks: parent sees all, kid sees tasks for them or both
  let visible = state.tasks.slice();
  if (u.role === "kid") {
    visible = visible.filter(
      t => t.assignedTo === u.id || t.assignedTo === "both"
    );
  }

  const active = visible
    .filter(t => !t.done)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const completed = visible
    .filter(t => t.done)
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

  listEl.innerHTML =
    active.length === 0
      ? `<div class="empty">No active tasks.</div>`
      : active.map(renderTaskCard).join("");

  completedEl.innerHTML =
    completed.length === 0
      ? `<div class="empty">No completed tasks yet.</div>`
      : completed.map(renderTaskCard).join("");
}

function renderTaskForm() {
  const kidOptions = state.users
    .filter(u => u.role === "kid")
    .map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`)
    .join("");

  return `
    <div class="form-card">
      <div class="form-row">
        <div>
          <label>Title</label>
          <input id="task-title" placeholder="e.g. Basketball practice" />
        </div>
        <div>
          <label>Type</label>
          <select id="task-type">
            <option value="basketball">Basketball</option>
            <option value="swimming">Swimming</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div>
          <label>Date</label>
          <input id="task-date" type="date" />
        </div>
        <div>
          <label>Time</label>
          <input id="task-time" type="time" />
        </div>
        <div>
          <label>Location</label>
          <input id="task-location" placeholder="e.g. Gym" />
        </div>
      </div>
      <div class="form-row">
        <div>
          <label>Assigned To</label>
          <select id="task-assign">
            ${kidOptions}
            <option value="both">Both kids</option>
          </select>
        </div>
        <div>
          <label>Notes</label>
          <input id="task-notes" placeholder="Optional" />
        </div>
      </div>
      <button id="task-add-btn" class="btn primary">Add Task</button>
    </div>
  `;
}

function bindTaskForm() {
  const btn = document.getElementById("task-add-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const title = document.getElementById("task-title").value.trim();
    if (!title) {
      toast("Please give the task a title.");
      return;
    }
    const task = {
      id: uid(),
      title,
      type: document.getElementById("task-type").value,
      date: document.getElementById("task-date").value,
      time: document.getElementById("task-time").value,
      location: document.getElementById("task-location").value.trim(),
      notes: document.getElementById("task-notes").value.trim(),
      assignedTo: document.getElementById("task-assign").value,
      done: false,
      createdBy: state.currentUser,
      createdAt: now(),
      completedAt: null
    };
    state.tasks.push(task);
    save(STORAGE_KEYS.tasks, state.tasks);

    // Notify assigned kids
    const targets =
      task.assignedTo === "both"
        ? state.users.filter(u => u.role === "kid")
        : state.users.filter(u => u.id === task.assignedTo);
    targets.forEach(k =>
      pushNotification(k.id, `New task: ${task.title}`)
    );

    renderAll();
    toast("Task added!");
  });
}

function renderTaskCard(task) {
  const u = currentUser();
  const assignee =
    task.assignedTo === "both"
      ? "Both kids"
      : (state.users.find(x => x.id === task.assignedTo) || {}).name || "Unknown";

  const canComplete = u.role === "kid" && !task.done;
  const canDelete = u.role === "parent";

  return `
    <div class="card task-${task.type} ${task.done ? "done" : ""}">
      <h4>${escapeHtml(task.title)} <span class="tag ${task.type}">${task.type}</span>
        ${task.done ? `<span class="tag done">Done</span>` : ""}
      </h4>
      <div class="meta"><strong>For:</strong> ${escapeHtml(assignee)}</div>
      ${task.date ? `<div class="meta"><strong>Date:</strong> ${escapeHtml(task.date)} ${task.time ? "at " + escapeHtml(task.time) : ""}</div>` : ""}
      ${task.location ? `<div class="meta"><strong>Where:</strong> ${escapeHtml(task.location)}</div>` : ""}
      ${task.notes ? `<div class="notes">${escapeHtml(task.notes)}</div>` : ""}
      <div class="actions">
        ${canComplete ? `<button class="btn success small" data-complete-task="${task.id}">Mark Done</button>` : ""}
        ${canDelete ? `<button class="btn danger small" data-delete-task="${task.id}">Delete</button>` : ""}
      </div>
    </div>
  `;
}

/* Delegated clicks for task buttons */
document.addEventListener("click", e => {
  const completeId = e.target.dataset && e.target.dataset.completeTask;
  if (completeId) {
    const t = state.tasks.find(x => x.id === completeId);
    if (t) {
      t.done = true;
      t.completedAt = now();
      save(STORAGE_KEYS.tasks, state.tasks);
      // Notify parents
      notifyRole("parent", `${currentUser().name} finished: ${t.title}`, currentUser().id);
      renderAll();
      toast("Nice work! Task completed.");
    }
  }
  const deleteId = e.target.dataset && e.target.dataset.deleteTask;
  if (deleteId && isParent()) {
    state.tasks = state.tasks.filter(x => x.id !== deleteId);
    save(STORAGE_KEYS.tasks, state.tasks);
    renderAll();
    toast("Task deleted.");
  }
});

/* =========================================================
   REQUESTS
   ========================================================= */
function renderRequests() {
  const formWrap = document.getElementById("request-form-wrap");
  const listEl = document.getElementById("requests-list");
  const u = currentUser();
  if (!u) return;

  if (u.role === "kid") {
    formWrap.innerHTML = `
      <div class="form-card">
        <label style="font-size:12px;font-weight:600;color:#888;margin-bottom:4px;display:block;">Ask your parents for something</label>
        <input id="request-input" placeholder="e.g. Can we have ice cream? What's for dinner?" />
        <button id="request-send-btn" class="btn primary">Send Request</button>
      </div>
    `;
    document.getElementById("request-send-btn").addEventListener("click", () => {
      const text = document.getElementById("request-input").value.trim();
      if (!text) {
        toast("Type something to request first.");
        return;
      }
      const req = {
        id: uid(),
        kidId: u.id,
        text,
        status: "pending",
        ts: now()
      };
      state.requests.push(req);
      save(STORAGE_KEYS.requests, state.requests);
      notifyRole("parent", `${u.name} asked: ${text}`, u.id);
      document.getElementById("request-input").value = "";
      renderAll();
      toast("Request sent to your parents!");
    });
  } else {
    formWrap.innerHTML = "";
  }

  let visible = state.requests.slice();
  if (u.role === "kid") {
    visible = visible.filter(r => r.kidId === u.id);
  }
  visible.sort((a, b) => b.ts - a.ts);

  listEl.innerHTML =
    visible.length === 0
      ? `<div class="empty">No requests yet.</div>`
      : visible.map(renderRequestCard).join("");
}

function renderRequestCard(req) {
  const kid = state.users.find(u => u.id === req.kidId);
  const kidName = kid ? kid.name : "Unknown";
  const u = currentUser();
  const canAnswer = u.role === "parent" && req.status === "pending";

  return `
    <div class="card">
      <h4>
        ${escapeHtml(req.text)}
        <span class="tag ${req.status}">${req.status}</span>
      </h4>
      <div class="meta">
        <strong>From:</strong> ${escapeHtml(kidName)}
        &nbsp;•&nbsp; ${formatTime(req.ts)}
      </div>
      <div class="actions">
        ${canAnswer ? `<button class="btn success small" data-approve="${req.id}">Approve</button>` : ""}
        ${canAnswer ? `<button class="btn danger small" data-deny="${req.id}">Deny</button>` : ""}
      </div>
    </div>
  `;
}

document.addEventListener("click", e => {
  const approveId = e.target.dataset && e.target.dataset.approve;
  const denyId = e.target.dataset && e.target.dataset.deny;
  if (approveId && isParent()) {
    const r = state.requests.find(x => x.id === approveId);
    if (r) {
      r.status = "approved";
      save(STORAGE_KEYS.requests, state.requests);
      pushNotification(r.kidId, `Your request was approved: ${r.text}`);
      renderAll();
      toast("Request approved.");
    }
  }
  if (denyId && isParent()) {
    const r = state.requests.find(x => x.id === denyId);
    if (r) {
      r.status = "denied";
      save(STORAGE_KEYS.requests, state.requests);
      pushNotification(r.kidId, `Your request was denied: ${r.text}`);
      renderAll();
      toast("Request denied.");
    }
  }
});

/* =========================================================
   MESSAGES
   ========================================================= */
function renderMessages() {
  const listEl = document.getElementById("messages-list");
  const sorted = state.messages.slice().sort((a, b) => b.ts - a.ts);
  listEl.innerHTML =
    sorted.length === 0
      ? `<div class="empty">No messages yet. Say hi to your family!</div>`
      : sorted
          .map(m => {
            const author = state.users.find(u => u.id === m.authorId);
            return `
              <div class="message">
                <div class="msg-head">
                  <strong>${escapeHtml(author ? author.name : "Unknown")}</strong>
                  <span>${formatTime(m.ts)}</span>
                </div>
                <div class="msg-body">${escapeHtml(m.text)}</div>
              </div>`;
          })
          .join("");
}

document.getElementById("message-send-btn").addEventListener("click", () => {
  const input = document.getElementById("message-input");
  const text = input.value.trim();
  if (!text) {
    toast("Write a message first.");
    return;
  }
  const msg = { id: uid(), authorId: state.currentUser, text, ts: now() };
  state.messages.push(msg);
  save(STORAGE_KEYS.messages, state.messages);
  // Notify everyone else
  state.users
    .filter(u => u.id !== state.currentUser)
    .forEach(u => pushNotification(u.id, `New message from ${currentUser().name}`));
  input.value = "";
  renderAll();
  toast("Message posted!");
});

/* =========================================================
   TOAST
   ========================================================= */
function toast(text) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.3s";
    setTimeout(() => el.remove(), 300);
  }, 2500);
}

/* =========================================================
   BOOT
   ========================================================= */
function boot() {
  initData();
  populateLoginUsers();

  // Restore session if logged in
  if (state.currentUser && state.users.some(u => u.id === state.currentUser)) {
    enterApp();
  } else {
    showScreen("login");
  }
}

boot();