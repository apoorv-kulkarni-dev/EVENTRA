/**
 * Gather — Event Management Frontend Application
 * Interacts with FastAPI backend at /api
 */

let allEvents = [];
let currentCategory = "All";
let searchQuery = "";
let currentSort = "newest";
let activeEventForAttendees = null;

// DOM Elements
const eventsGrid = document.getElementById("eventsGrid");
const emptyState = document.getElementById("emptyState");
const resultsCount = document.getElementById("resultsCount");
const searchInput = document.getElementById("searchInput");
const btnClearSearch = document.getElementById("btnClearSearch");
const categoryFilters = document.getElementById("categoryFilters");
const sortSelect = document.getElementById("sortSelect");

// Metrics
const metricTotalEvents = document.getElementById("metricTotalEvents");
const metricTotalRegistrations = document.getElementById("metricTotalRegistrations");
const metricSpotsAvailable = document.getElementById("metricSpotsAvailable");
const metricAvgFill = document.getElementById("metricAvgFill");
const dbStatusBadge = document.getElementById("dbStatusBadge");
const dbStatusText = document.getElementById("dbStatusText");

// Modals
const modalCreateEvent = document.getElementById("modalCreateEvent");
const btnOpenCreateEvent = document.getElementById("btnOpenCreateEvent");
const btnCloseCreateModal = document.getElementById("btnCloseCreateModal");
const btnCancelCreate = document.getElementById("btnCancelCreate");
const formCreateEvent = document.getElementById("formCreateEvent");
const btnEmptyCreate = document.getElementById("btnEmptyCreate");

const modalRegisterGuest = document.getElementById("modalRegisterGuest");
const btnCloseRegisterModal = document.getElementById("btnCloseRegisterModal");
const btnCancelRegister = document.getElementById("btnCancelRegister");
const formRegisterGuest = document.getElementById("formRegisterGuest");
const regEventId = document.getElementById("regEventId");
const regEventSummary = document.getElementById("regEventSummary");
const regEventSubtitle = document.getElementById("regEventSubtitle");
const regErrorAlert = document.getElementById("regErrorAlert");

const modalAttendees = document.getElementById("modalAttendees");
const btnCloseAttendeesModal = document.getElementById("btnCloseAttendeesModal");
const attendeesModalTitle = document.getElementById("attendeesModalTitle");
const attendeesModalSubtitle = document.getElementById("attendeesModalSubtitle");
const attendeesTableBody = document.getElementById("attendeesTableBody");
const emptyAttendeesState = document.getElementById("emptyAttendeesState");
const btnExportCSV = document.getElementById("btnExportCSV");
const toastContainer = document.getElementById("toastContainer");

// -------------------------------------------------------------
// Toast Notifications
// -------------------------------------------------------------
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  const icon = type === "success"
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;

  toast.innerHTML = `
    <span>${icon}</span>
    <span>${escapeHtml(message)}</span>
  `;

  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// -------------------------------------------------------------
// Initialization & Health Check
// -------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  checkHealth();
  loadEvents();
  setupEventListeners();

  // Set default minimum date for event creation to today
  const today = new Date().toISOString().split("T")[0];
  const dateInput = document.getElementById("createDate");
  if (dateInput) {
    dateInput.min = today;
    dateInput.value = today;
  }
});

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Health check failed");
    const data = await res.json();

    const dot = dbStatusBadge.querySelector(".pulse-dot");
    if (data.database === "mongodb") {
      dbStatusText.textContent = "MongoDB Connected";
      dot.classList.remove("warning");
    } else {
      dbStatusText.textContent = "In-Memory Mode";
      dot.classList.add("warning");
    }
  } catch (err) {
    dbStatusText.textContent = "Offline";
    const dot = dbStatusBadge.querySelector(".pulse-dot");
    dot.classList.add("warning");
  }
}

// -------------------------------------------------------------
// Load and Filter Events
// -------------------------------------------------------------
async function loadEvents() {
  try {
    resultsCount.textContent = "Fetching events...";
    const params = new URLSearchParams();
    if (currentCategory && currentCategory !== "All") {
      params.append("category", currentCategory);
    }
    if (searchQuery.trim()) {
      params.append("search", searchQuery.trim());
    }

    const url = `/api/events?${params.toString()}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);

    allEvents = await res.json();
    updateMetrics(allEvents);
    renderEvents();
  } catch (err) {
    console.error("Error loading events:", err);
    resultsCount.textContent = "Error loading events";
    showToast("Failed to load events from server.", "error");
  }
}

function updateMetrics(events) {
  const totalEvents = events.length;
  let totalRegistrations = 0;
  let totalCapacity = 0;

  events.forEach((evt) => {
    totalRegistrations += evt.registered_count || 0;
    totalCapacity += evt.capacity || 0;
  });

  const spotsAvailable = Math.max(0, totalCapacity - totalRegistrations);
  const fillRate = totalCapacity > 0 ? Math.round((totalRegistrations / totalCapacity) * 100) : 0;

  metricTotalEvents.textContent = totalEvents.toLocaleString();
  metricTotalRegistrations.textContent = totalRegistrations.toLocaleString();
  metricSpotsAvailable.textContent = spotsAvailable.toLocaleString();
  metricAvgFill.textContent = `${fillRate}%`;
}

function renderEvents() {
  let displayList = [...allEvents];

  // Sorting
  if (currentSort === "newest") {
    displayList.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  } else if (currentSort === "date") {
    displayList.sort((a, b) => new Date(a.date) - new Date(b.date));
  } else if (currentSort === "remaining") {
    displayList.sort((a, b) => b.remaining_capacity - a.remaining_capacity);
  } else if (currentSort === "title") {
    displayList.sort((a, b) => a.title.localeCompare(b.title));
  }

  resultsCount.textContent = `Showing ${displayList.length} of ${allEvents.length} events`;

  if (displayList.length === 0) {
    eventsGrid.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  eventsGrid.innerHTML = displayList.map(createEventCardHTML).join("");

  // Attach event card button handlers
  displayList.forEach((evt) => {
    const regBtn = document.getElementById(`btnReg-${evt.id}`);
    if (regBtn && !evt.is_full) {
      regBtn.addEventListener("click", () => openRegisterModal(evt));
    }

    const attBtn = document.getElementById(`btnAtt-${evt.id}`);
    if (attBtn) {
      attBtn.addEventListener("click", () => openAttendeesModal(evt));
    }

    const delBtn = document.getElementById(`btnDel-${evt.id}`);
    if (delBtn) {
      delBtn.addEventListener("click", () => confirmDeleteEvent(evt));
    }
  });
}

function createEventCardHTML(evt) {
  const percentFilled = evt.capacity > 0 ? Math.min(100, Math.round((evt.registered_count / evt.capacity) * 100)) : 0;

  let progressClass = "";
  if (percentFilled >= 100) {
    progressClass = "danger";
  } else if (percentFilled >= 75) {
    progressClass = "warning";
  }

  const defaultImage = "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&auto=format&fit=crop&q=80";
  const coverUrl = evt.image_url || defaultImage;

  const priceTag = evt.price <= 0
    ? `<span class="badge-price">Free</span>`
    : `<span class="badge-price paid">$${evt.price.toFixed(2)}</span>`;

  const soldOutBadge = evt.is_full
    ? `<div class="badge-sold-out">Capacity Reached</div>`
    : "";

  return `
    <div class="event-card" id="card-${evt.id}">
      <div class="event-cover-wrapper">
        <img src="${coverUrl}" alt="${escapeHtml(evt.title)}" class="event-cover-img" loading="lazy" onerror="this.src='${defaultImage}'" />
        <div class="event-badges-overlay">
          <span class="badge-category">${escapeHtml(evt.category)}</span>
          ${priceTag}
        </div>
        ${soldOutBadge}
      </div>

      <div class="event-body">
        <h3 class="event-title" title="${escapeHtml(evt.title)}">${escapeHtml(evt.title)}</h3>
        
        <div class="event-meta">
          <div class="meta-item">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span>${escapeHtml(evt.date)} &bull; ${escapeHtml(evt.time || '10:00 AM')}</span>
          </div>
          <div class="meta-item">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <span class="truncate" title="${escapeHtml(evt.location)}">${escapeHtml(evt.location)}</span>
          </div>
        </div>

        <p class="event-description">${escapeHtml(evt.description || 'No description provided.')}</p>

        <div class="capacity-container">
          <div class="capacity-info">
            <span class="capacity-label">Attendance:</span>
            <span class="capacity-count">${evt.registered_count} / ${evt.capacity} registered (${percentFilled}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-bar ${progressClass}" style="width: ${percentFilled}%"></div>
          </div>
        </div>

        <div class="event-actions">
          <button id="btnReg-${evt.id}" class="btn btn-primary btn-sm" ${evt.is_full ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <line x1="19" y1="8" x2="19" y2="14"></line>
              <line x1="22" y1="11" x2="16" y2="11"></line>
            </svg>
            <span>${evt.is_full ? 'Sold Out' : 'Register Guest'}</span>
          </button>
          
          <button id="btnAtt-${evt.id}" class="btn btn-secondary btn-sm" title="View Attendee List">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            <span>Attendees (${evt.registered_count})</span>
          </button>

          <button id="btnDel-${evt.id}" class="btn btn-danger-outline btn-icon-only" title="Delete Event">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </div>
    </div>
  `;
}

// -------------------------------------------------------------
// Create Event Handling
// -------------------------------------------------------------
function openCreateModal() {
  formCreateEvent.reset();
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("createDate").value = today;
  document.getElementById("createPrice").value = "0.00";
  document.getElementById("createCapacity").value = "50";
  modalCreateEvent.classList.remove("hidden");
}

function closeCreateModal() {
  modalCreateEvent.classList.add("hidden");
}

async function handleCreateEventSubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById("btnSubmitCreate");
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Creating...";

  const payload = {
    title: document.getElementById("createTitle").value.trim(),
    category: document.getElementById("createCategory").value,
    price: parseFloat(document.getElementById("createPrice").value || 0),
    date: document.getElementById("createDate").value,
    time: document.getElementById("createTime").value.trim() || "10:00 AM",
    capacity: parseInt(document.getElementById("createCapacity").value, 10),
    location: document.getElementById("createLocation").value.trim(),
    image_url: document.getElementById("createImageUrl").value.trim() || null,
    description: document.getElementById("createDescription").value.trim(),
  };

  try {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Server error (${res.status})`);
    }

    const created = await res.json();
    closeCreateModal();
    showToast(`Event "${created.title}" created successfully!`, "success");
    await loadEvents();
  } catch (err) {
    alert(`Could not create event: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}

// -------------------------------------------------------------
// Register Guest Handling
// -------------------------------------------------------------
function openRegisterModal(evt) {
  formRegisterGuest.reset();
  regErrorAlert.classList.add("hidden");
  regErrorAlert.textContent = "";

  regEventId.value = evt.id;
  regEventSubtitle.textContent = `For: ${evt.title}`;

  regEventSummary.innerHTML = `
    <h4>${escapeHtml(evt.title)}</h4>
    <div class="event-summary-meta">
      <span>📅 ${escapeHtml(evt.date)} at ${escapeHtml(evt.time || '10:00 AM')}</span>
      <span>📍 ${escapeHtml(evt.location)}</span>
      <span>🎟️ ${evt.remaining_capacity} spots left (${evt.registered_count}/${evt.capacity})</span>
      <span>💵 ${evt.price > 0 ? '$' + evt.price.toFixed(2) : 'Free Admission'}</span>
    </div>
  `;

  modalRegisterGuest.classList.remove("hidden");
}

function closeRegisterModal() {
  modalRegisterGuest.classList.add("hidden");
}

async function handleRegisterGuestSubmit(e) {
  e.preventDefault();
  regErrorAlert.classList.add("hidden");
  regErrorAlert.textContent = "";

  const submitBtn = document.getElementById("btnSubmitRegister");
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Registering...";

  const eventId = regEventId.value;
  const payload = {
    name: document.getElementById("regGuestName").value.trim(),
    email: document.getElementById("regGuestEmail").value.trim().toLowerCase(),
    notes: document.getElementById("regGuestNotes").value.trim(),
  };

  try {
    const res = await fetch(`/api/events/${eventId}/registrations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Registration failed (${res.status})`);
    }

    const regResponse = await res.json();
    closeRegisterModal();
    showToast(`Registered ${regResponse.name} (${regResponse.email}) successfully!`, "success");
    await loadEvents();
  } catch (err) {
    // Show duplicate email or capacity error right in modal
    regErrorAlert.textContent = err.message;
    regErrorAlert.classList.remove("hidden");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}

// -------------------------------------------------------------
// Attendees Modal & CSV Export
// -------------------------------------------------------------
async function openAttendeesModal(evt) {
  activeEventForAttendees = evt;
  attendeesModalTitle.textContent = `Attendees: ${evt.title}`;
  attendeesModalSubtitle.textContent = `Total confirmed: ${evt.registered_count} / ${evt.capacity} capacity`;

  attendeesTableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 24px;">Loading attendee roster...</td></tr>`;
  emptyAttendeesState.classList.add("hidden");
  modalAttendees.classList.remove("hidden");

  try {
    const res = await fetch(`/api/events/${evt.id}/registrations`);
    if (!res.ok) throw new Error("Could not fetch registrations");
    const attendees = await res.json();
    activeEventForAttendees.attendeeList = attendees;

    if (attendees.length === 0) {
      attendeesTableBody.innerHTML = "";
      emptyAttendeesState.classList.remove("hidden");
      return;
    }

    emptyAttendeesState.classList.add("hidden");
    attendeesTableBody.innerHTML = attendees.map((att) => {
      const dateFormatted = att.registered_at
        ? new Date(att.registered_at).toLocaleString()
        : "N/A";
      return `
        <tr>
          <td><strong>${escapeHtml(att.name)}</strong></td>
          <td><code style="color: var(--accent-blue);">${escapeHtml(att.email)}</code></td>
          <td style="color: var(--text-secondary);">${dateFormatted}</td>
          <td style="color: var(--text-muted);">${escapeHtml(att.notes || '—')}</td>
        </tr>
      `;
    }).join("");
  } catch (err) {
    attendeesTableBody.innerHTML = `<tr><td colspan="4" style="color: var(--accent-rose); text-align: center;">Error loading attendees: ${err.message}</td></tr>`;
  }
}

function closeAttendeesModal() {
  modalAttendees.classList.add("hidden");
  activeEventForAttendees = null;
}

function exportAttendeesToCSV() {
  if (!activeEventForAttendees || !activeEventForAttendees.attendeeList || activeEventForAttendees.attendeeList.length === 0) {
    alert("No attendee records available to export.");
    return;
  }

  const list = activeEventForAttendees.attendeeList;
  const headers = ["Name", "Email", "Registered At", "Notes"];
  const rows = list.map((a) => [
    `"${(a.name || '').replace(/"/g, '""')}"`,
    `"${(a.email || '').replace(/"/g, '""')}"`,
    `"${(a.registered_at || '').replace(/"/g, '""')}"`,
    `"${(a.notes || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  const sanitizedTitle = (activeEventForAttendees.title || "event").toLowerCase().replace(/[^a-z0-9]/g, "_");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `attendees_${sanitizedTitle}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// -------------------------------------------------------------
// Delete Event Handling
// -------------------------------------------------------------
async function confirmDeleteEvent(evt) {
  const confirmed = confirm(`Are you sure you want to delete "${evt.title}"?\n\nThis will permanently delete the event and all ${evt.registered_count} guest registration(s).`);
  if (!confirmed) return;

  try {
    const res = await fetch(`/api/events/${evt.id}`, { method: "DELETE" });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    showToast(`Deleted "${evt.title}" and ${data.deleted_registrations} registration(s).`, "success");
    await loadEvents();
  } catch (err) {
    alert(`Could not delete event: ${err.message}`);
  }
}

// -------------------------------------------------------------
// Setup Listeners
// -------------------------------------------------------------
function setupEventListeners() {
  // Modal buttons
  btnOpenCreateEvent.addEventListener("click", openCreateModal);
  btnCloseCreateModal.addEventListener("click", closeCreateModal);
  btnCancelCreate.addEventListener("click", closeCreateModal);
  formCreateEvent.addEventListener("submit", handleCreateEventSubmit);
  btnEmptyCreate.addEventListener("click", openCreateModal);

  btnCloseRegisterModal.addEventListener("click", closeRegisterModal);
  btnCancelRegister.addEventListener("click", closeRegisterModal);
  formRegisterGuest.addEventListener("submit", handleRegisterGuestSubmit);

  btnCloseAttendeesModal.addEventListener("click", closeAttendeesModal);
  btnExportCSV.addEventListener("click", exportAttendeesToCSV);

  // Close modals on clicking outside panel
  [modalCreateEvent, modalRegisterGuest, modalAttendees].forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) {
        m.classList.add("hidden");
      }
    });
  });

  // Search input with debounce
  let searchTimeout = null;
  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    if (searchQuery.trim()) {
      btnClearSearch.classList.remove("hidden");
    } else {
      btnClearSearch.classList.add("hidden");
    }

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      loadEvents();
    }, 280);
  });

  btnClearSearch.addEventListener("click", () => {
    searchInput.value = "";
    searchQuery = "";
    btnClearSearch.classList.add("hidden");
    loadEvents();
  });

  // Category filter pills
  categoryFilters.addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill) return;

    categoryFilters.querySelectorAll(".filter-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");

    currentCategory = pill.getAttribute("data-category");
    loadEvents();
  });

  // Sort dropdown
  sortSelect.addEventListener("change", (e) => {
    currentSort = e.target.value;
    renderEvents();
  });
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
