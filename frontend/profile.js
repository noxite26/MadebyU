// profile.js — Personal profile with tabs
// Shows logged-in user's designs, orders, saved designs, and account settings
// SOURCE OF TRUTH: MySQL database via /api/designs (not localStorage)

(function () {
  // Check authentication
  const currentUser = JSON.parse(localStorage.getItem("mby_user"));
  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  const API_BASE = "http://localhost:5001/api";

  // Helper: get JWT token
  function getToken() {
    return localStorage.getItem("token") || null;
  }

  // Helper: authenticated fetch wrapper
  async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    try {
      const res = await fetch(API_BASE + path, { ...options, headers });
      const body = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, body };
    } catch (err) {
      console.error("[Profile] apiFetch error:", err);
      return { ok: false, networkError: true, body: {} };
    }
  }

  // Name generator for designs
  const adjectives = [
    "Midnight",
    "Urban",
    "Neon",
    "Quiet",
    "After",
    "Static",
    "Concrete",
    "Electric",
    "Silent",
    "Cosmic",
    "Digital",
    "Vintage",
    "Abstract",
    "Retro",
    "Modern",
  ];
  const nouns = [
    "Bloom",
    "Pulse",
    "Drift",
    "Chaos",
    "Hours",
    "Dreams",
    "Rose",
    "Wave",
    "Echo",
    "Shadow",
    "Light",
    "Storm",
    "Flame",
    "Mist",
    "Void",
  ];

  function generateDesignName() {
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return adj + " " + noun;
  }

  // ==========================================
  // localStorage helpers (for non-design data)
  // ==========================================

  function loadUsers() {
    try {
      return JSON.parse(localStorage.getItem("mby_users") || "[]");
    } catch (e) {
      return [];
    }
  }
  function saveUsers(users) {
    localStorage.setItem("mby_users", JSON.stringify(users));
  }

  function findUserByEmail(email) {
    const users = loadUsers();
    return (
      users.find(
        (u) => u.email && u.email.toLowerCase() === email.toLowerCase(),
      ) || null
    );
  }

  // Ensure current user is in mby_users with an id
  function ensureCurrentUserRegistered() {
    const users = loadUsers();
    let existing = findUserByEmail(currentUser.email);
    if (!existing) {
      existing = {
        id: "u_" + btoa(currentUser.email).replace(/=+$/, "").slice(0, 8),
        name: currentUser.name,
        email: currentUser.email,
        avatar: `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`,
      };
      users.push(existing);
      saveUsers(users);
    }
    return existing;
  }

  const currentUserFull = ensureCurrentUserRegistered();

  // --- Load saved designs (community-saved, localStorage only) ---
  function loadSavedDesigns() {
    const savedKey = "mby_saved_designs";
    const allSaved = JSON.parse(localStorage.getItem(savedKey) || "{}");
    return allSaved[currentUserFull.id] || [];
  }

  // ==========================================
  // SETUP PROFILE HEADER
  // ==========================================

  function setupProfileHeader() {
    const profileUsername = document.getElementById("profileUsername");
    const profileEmail = document.getElementById("profileEmail");
    const profileAvatar = document.getElementById("profileAvatar");
    const logoutBtn = document.getElementById("logoutBtn");

    profileUsername.textContent = currentUser.name || "My Profile";
    profileEmail.textContent = currentUser.email;
    profileAvatar.src =
      currentUserFull.avatar ||
      `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`;
    profileAvatar.alt = currentUser.name;

    logoutBtn.addEventListener("click", () => {
      const confirmed = confirm("Are you sure you want to log out?");
      if (confirmed) {
        localStorage.removeItem("mby_user");
        window.location.href = "login.html";
      }
    });
  }

  // ==========================================
  // TAB NAVIGATION
  // ==========================================

  function initTabs() {
    const tabButtons = document.querySelectorAll(".profile-tab-btn");
    const tabContents = document.querySelectorAll(".profile-tab-content");

    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tabName = btn.dataset.tab;

        tabButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        tabContents.forEach((content) => content.classList.remove("active"));
        document.getElementById(`tab-${tabName}`).classList.add("active");

        if (tabName === "orders") renderOrders();
        else if (tabName === "saved") renderSavedDesigns();
        else if (tabName === "settings") loadSettings();
        else if (tabName === "designs") renderDesigns();
      });
    });
  }

  // ==========================================
  // DESIGN MANAGEMENT
  // ==========================================

  function addToCart(designId, designName) {
    showSizeSelector(designId, designName, (size) => {
      const cart = JSON.parse(localStorage.getItem("mby_cart") || "[]");
      const existing = cart.find(
        (item) => item.designId === designId && item.size === size,
      );

      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({ designId, size, quantity: 1, name: designName });
      }
      localStorage.setItem("mby_cart", JSON.stringify(cart));
      alert(`${designName} (${size}) added to cart!`);
    });
  }

  function orderDesign(designId) {
    showSizeSelector(designId, "Design", (size) => {
      const cart = JSON.parse(localStorage.getItem("mby_cart") || "[]");
      const existing = cart.find(
        (item) => item.designId === designId && item.size === size,
      );

      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({ designId, size, quantity: 1, name: "Design" });
      }
      localStorage.setItem("mby_cart", JSON.stringify(cart));
      window.location.href = "cart.html";
    });
  }

  function showSizeSelector(designId, designName, callback) {
    const modal = document.getElementById("sizeModal");
    modal.style.display = "flex";

    const sizeButtons = modal.querySelectorAll(".size-option-btn");
    sizeButtons.forEach((btn) => {
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
    });

    modal.querySelectorAll(".size-option-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const size = btn.dataset.size;
        modal.style.display = "none";
        callback(size);
      });
    });
  }

  document.getElementById("closeSizeModal").addEventListener("click", () => {
    document.getElementById("sizeModal").style.display = "none";
  });

  // ── FIX (Issue 2): deleteDesign now calls DELETE /api/designs/:id ──────────
  // Previously this only removed from localStorage, leaving DB records intact.
  // Now it calls the backend and only updates the UI after a confirmed deletion.
  async function deleteDesign(designId) {
    if (!confirm("Delete this design? This cannot be undone.")) return;

    if (!getToken()) {
      alert("You must be logged in to delete designs.");
      return;
    }

    const result = await apiFetch(`/designs/${designId}`, { method: "DELETE" });

    if (result.networkError) {
      alert("Network error — could not reach the server. Please try again.");
      return;
    }

    if (result.status === 404) {
      alert("Design not found. It may have already been deleted.");
      renderDesigns(); // Refresh to sync UI
      return;
    }

    if (result.status === 403) {
      alert("You do not have permission to delete this design.");
      return;
    }

    if (result.status === 409) {
      alert(
        result.body.message ||
          "This design is tied to an order and cannot be deleted.",
      );
      return;
    }

    if (!result.ok) {
      alert(
        `Failed to delete design: ${result.body.message || "Server error"}`,
      );
      return;
    }

    console.log(`✅ [Profile] Design ${designId} deleted from database`);
    // Re-fetch from DB so UI always reflects the true database state
    renderDesigns();
  }

  // ==========================================
  // POST DESIGN PUBLICLY TO COMMUNITY
  // ==========================================

  async function postDesignFromProfile(designId, designTitle) {
    if (!getToken()) {
      alert("You must be logged in to post designs.");
      return;
    }

    // Confirm action
    if (
      !confirm(
        `Post "${designTitle}" to the community?\n\nYour design will be visible to all users.`,
      )
    ) {
      return;
    }

    const btn = document.getElementById(`post-btn-${designId}`);
    if (btn) btn.disabled = true;

    try {
      const res = await apiFetch("/community/posts", {
        method: "POST",
        body: JSON.stringify({
          design_id: parseInt(designId),
          content: designTitle,
        }),
      });

      if (!res.ok) {
        if (res.body.already_posted) {
          alert(
            `⚠️ "${designTitle}" has already been posted to the community.`,
          );
        } else {
          alert(`Failed to post design: ${res.body.message || "Server error"}`);
        }
        if (btn) btn.disabled = false;
        return;
      }

      console.log(`✅ [Profile] Design ${designId} posted to community`);
      alert(
        `✅ "${designTitle}" posted to community successfully!\n\nYour design is now visible to all users.`,
      );

      // Re-fetch designs from DB so the badge flips to "🌍 Public"
      // and the "Make Private" button appears in place of "Post Publicly"
      renderDesigns();
    } catch (err) {
      console.error("[Profile] Post error:", err);
      alert("Error posting design. Please try again.");
      if (btn) btn.disabled = false;
    }
  }

  // ==========================================
  // MY DESIGNS TAB
  // ==========================================

  // ── FIX (Issue 1): renderDesigns now fetches from GET /api/designs ──────────
  // Previously this read from localStorage['mby_designs'][currentUserFull.id].
  // That localStorage key uses a derived ID (base64 of email) which never matches
  // the MySQL creator_id (integer), so none of the DB designs were shown.
  // Now the single source of truth is the database — always in sync on refresh.
  async function renderDesigns() {
    const designGrid = document.getElementById("designShowcaseGrid");
    const emptyState = document.getElementById("emptyStateDesigns");

    // Show loading state
    designGrid.style.display = "grid";
    emptyState.style.display = "none";
    designGrid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:40px;color:#888;">
        <div style="font-size:32px;margin-bottom:12px">⏳</div>
        <p>Loading your designs…</p>
      </div>`;

    if (!getToken()) {
      designGrid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:40px;color:#888;">
          <p>Please log in to view your designs.</p>
        </div>`;
      return;
    }

    const result = await apiFetch("/designs");

    if (result.networkError) {
      designGrid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:40px;color:#e44;">
          <div style="font-size:32px;margin-bottom:12px">⚠️</div>
          <p>Could not reach the server. Make sure the backend is running.</p>
        </div>`;
      return;
    }

    if (!result.ok) {
      designGrid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:40px;color:#e44;">
          <p>Error loading designs: ${result.body.message || "Unknown error"}</p>
        </div>`;
      return;
    }

    // API returns all designs for the logged-in user (WHERE creator_id = user_id)
    const dbDesigns = Array.isArray(result.body) ? result.body : [];
    const savedDesigns = loadSavedDesigns();

    console.log(
      `✅ [Profile] Loaded ${dbDesigns.length} designs from database`,
    );

    // Merge DB designs with community-saved designs (no duplicates)
    const savedDesignsFiltered = savedDesigns.filter(
      (sd) => !dbDesigns.some((db) => String(db.id) === String(sd.id)),
    );
    const allDesigns = [...dbDesigns, ...savedDesignsFiltered];

    if (allDesigns.length === 0) {
      designGrid.style.display = "none";
      emptyState.style.display = "block";
      return;
    }

    designGrid.style.display = "grid";
    emptyState.style.display = "none";

    designGrid.innerHTML = allDesigns
      .map((design) => {
        // Normalize field names — DB uses image_url, localStorage uses image/img
        const imgSrc = design.image_url || design.image || design.img || "";
        const title = design.title || design.name || generateDesignName();
        const designId = design.id;
        // A design is "from DB" if it has creator_id or image_url (DB fields)
        const isFromDB =
          design.creator_id !== undefined || design.image_url !== undefined;
        const isSaved = savedDesigns.some(
          (d) => String(d.id) === String(designId),
        );
        const isPublic = Boolean(design.is_public);

        // Public/Private tag badge
        const visibilityBadge = isFromDB
          ? `<span class="design-visibility-tag ${isPublic ? 'tag-public' : 'tag-private'}">
               ${isPublic ? '🌍 Public' : '🔒 Private'}
             </span>`
          : '';

        // Action buttons: show Post Publicly only if private, Make Private only if public
        const postBtn = isFromDB && !isPublic
          ? `<button class="btn btn-sm btn-success" id="post-btn-${designId}" onclick="postDesignFromProfile('${designId}', '${title.replace(/'/g, "\\'")}')">Post Publicly</button>`
          : '';
        const unpublishBtn = isFromDB && isPublic
          ? `<button class="btn btn-sm btn-make-private" id="unpublish-btn-${designId}" onclick="unpublishDesign('${designId}', '${title.replace(/'/g, "\\'")}')">Make Private</button>`
          : '';
        const deleteBtn = isFromDB
          ? `<button class="btn btn-sm btn-secondary" style="background:#ff4444;color:white;border-color:#ff4444" onclick="deleteDesign('${designId}')">Delete</button>`
          : '';

        return `
        <div class="design-showcase-card" data-design-id="${designId}">
          <div class="design-image-wrapper">
            <img src="${imgSrc}" alt="${title}" class="design-image"
              onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDMwMCA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjIwIiB5PSIyMCIgd2lkdGg9IjI2MCIgaGVpZ2h0PSIzNjAiIHJ4PSIyNCIgcnk9IjI0Ij48L3JlY3Q+PGNpcmNsZSBjeD0iMTUwIiBjeT0iMjAwIiByPSI0MCI+PC9jaXJjbGU+PC9zdmc+'" />
            ${isSaved ? '<span class="saved-badge">Saved</span>' : ""}
            ${visibilityBadge}
          </div>
          <div class="design-card-content">
            <h3 class="design-title">${title}</h3>
            ${design.created_at ? `<p style="font-size:11px;color:#999;margin:0 0 8px">Created ${new Date(design.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>` : ""}
            <div class="design-card-actions">
              <button class="btn btn-sm btn-secondary" onclick="addToCart('${designId}', '${title.replace(/'/g, "\\'")}')">Add to Cart</button>
              <button class="btn btn-sm btn-primary" onclick="orderDesign('${designId}')">Order</button>
              ${postBtn}
              ${unpublishBtn}
              ${deleteBtn}
            </div>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // ==========================================
  // MY ORDERS TAB
  // ==========================================

  function renderOrders() {
    const ordersGrid = document.getElementById("ordersGrid");
    const emptyState = document.getElementById("emptyStateOrders");

    const orders = JSON.parse(localStorage.getItem("mby_orders") || "[]");

    if (orders.length === 0) {
      ordersGrid.style.display = "none";
      emptyState.style.display = "block";
      return;
    }

    ordersGrid.style.display = "grid";
    emptyState.style.display = "none";

    orders.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    ordersGrid.innerHTML = orders
      .map((order) => {
        const orderDate = new Date(order.date || Date.now());
        const formattedDate = orderDate.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        const items = order.items || [];
        const total =
          order.total ||
          items.reduce((sum, item) => sum + item.price * item.quantity, 0);

        return `
        <div class="order-card">
          <div class="order-header">
            <div>
              <h3 class="order-id">Order #${order.id || Math.random().toString(36).substr(2, 9).toUpperCase()}</h3>
              <p class="order-date">${formattedDate}</p>
            </div>
            <span class="order-status ${order.status || "pending"}">${order.status || "Pending"}</span>
          </div>
          <div class="order-items">
            ${items.map((item) => `<div class="order-item"><span>${item.name || "Design"} (${item.size || "N/A"})</span><span>₹${item.price * item.quantity}</span></div>`).join("")}
          </div>
          <div class="order-footer"><strong>Total: ₹${total.toLocaleString("en-IN")}</strong></div>
        </div>
      `;
      })
      .join("");
  }

  // ==========================================
  // SAVED DESIGNS TAB
  // ==========================================

  function renderSavedDesigns() {
    const savedGrid = document.getElementById("savedDesignsGrid");
    const emptyState = document.getElementById("emptyStateSaved");

    const savedDesigns = loadSavedDesigns();

    if (savedDesigns.length === 0) {
      savedGrid.style.display = "none";
      emptyState.style.display = "block";
      return;
    }

    savedGrid.style.display = "grid";
    emptyState.style.display = "none";

    savedGrid.innerHTML = savedDesigns
      .map((design) => {
        const title = design.name || design.title || generateDesignName();

        return `
        <div class="design-showcase-card">
          <div class="design-image-wrapper">
            <img src="${design.image || design.img}" alt="${title}" class="design-image"
              onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDMwMCA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjIwIiB5PSIyMCIgd2lkdGg9IjI2MCIgaGVpZ2h0PSIzNjAiIHJ4PSIyNCIgcnk9IjI0Ij48L3JlY3Q+PGNpcmNsZSBjeD0iMTUwIiBjeT0iMjAwIiByPSI0MCI+PC9jaXJjbGU+PC9zdmc+'" />
            <span class="saved-badge">Saved</span>
          </div>
          <div class="design-card-content">
            <h3 class="design-title">${title}</h3>
            <div class="design-card-actions">
              <button class="btn btn-sm btn-secondary" onclick="addToCart('${design.id}', '${title}')">Add to Cart</button>
              <button class="btn btn-sm btn-primary" onclick="orderDesign('${design.id}')">Order</button>
            </div>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // ==========================================
  // ACCOUNT SETTINGS TAB
  // ==========================================

  function loadSettings() {
    const settingsEmail = document.getElementById("settingsEmail");
    const settingsName = document.getElementById("settingsName");

    settingsEmail.value = currentUser.email;
    settingsName.value = currentUser.name || "";

    const updateBtn = document.getElementById("updateProfileBtn");
    const saveBtn = document.getElementById("savePreferencesBtn");
    const deleteBtn = document.getElementById("deleteAccountBtn");

    updateBtn.onclick = updateProfile;
    saveBtn.onclick = savePreferences;
    deleteBtn.onclick = deleteAccount;
  }

  function updateProfile() {
    const newName = document.getElementById("settingsName").value.trim();

    if (!newName) {
      alert("Please enter a name");
      return;
    }

    currentUser.name = newName;
    localStorage.setItem("mby_user", JSON.stringify(currentUser));

    const users = loadUsers();
    const userIndex = users.findIndex((u) => u.email === currentUser.email);
    if (userIndex !== -1) {
      users[userIndex].name = newName;
      saveUsers(users);
    }

    alert("Profile updated successfully!");
    setupProfileHeader();
  }

  function savePreferences() {
    const emailNotifications =
      document.getElementById("emailNotifications").checked;
    const orderUpdates = document.getElementById("orderUpdates").checked;
    const marketingEmails = document.getElementById("marketingEmails").checked;

    const preferences = { emailNotifications, orderUpdates, marketingEmails };
    localStorage.setItem(
      "mby_preferences_" + currentUser.email,
      JSON.stringify(preferences),
    );
    alert("Preferences saved successfully!");
  }

  function deleteAccount() {
    const confirmed = confirm(
      "Delete your account? This cannot be undone. All your designs and orders will be permanently deleted.",
    );
    if (!confirmed) return;

    localStorage.removeItem("mby_user");
    localStorage.removeItem("mby_following");
    localStorage.removeItem("mby_followers");
    alert("Your account has been deleted. Redirecting to login...");
    window.location.href = "login.html";
  }

  // ==========================================
  // MAKE DESIGN PRIVATE (UNPUBLISH)
  // ==========================================

  async function unpublishDesign(designId, designTitle) {
    if (!getToken()) {
      alert("You must be logged in.");
      return;
    }
    if (!confirm(`Make "${designTitle}" private?\n\nIt will be removed from the community feed.`)) return;

    const btn = document.getElementById(`unpublish-btn-${designId}`);
    if (btn) btn.disabled = true;

    try {
      const res = await apiFetch(`/community/posts/design/${designId}`, { method: "DELETE" });
      if (!res.ok) {
        alert(`Failed: ${res.body.message || "Server error"}`);
        if (btn) btn.disabled = false;
        return;
      }
      alert(`✅ "${designTitle}" is now private.`);
      renderDesigns(); // refresh cards
    } catch (err) {
      console.error("[Profile] Unpublish error:", err);
      alert("Error making design private. Please try again.");
      if (btn) btn.disabled = false;
    }
  }

  // ==========================================
  // MAKE FUNCTIONS GLOBAL
  // ==========================================

  window.addToCart = addToCart;
  window.orderDesign = orderDesign;
  window.deleteDesign = deleteDesign;
  window.postDesignFromProfile = postDesignFromProfile;
  window.unpublishDesign = unpublishDesign;


  // ==========================================
  // INIT
  // ==========================================

  setupProfileHeader();
  initTabs();
  renderDesigns();
})();
