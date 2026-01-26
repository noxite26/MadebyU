// profile.js — Personal profile with tabs
// Shows logged-in user's designs, orders, saved designs, and account settings

(function () {
  // Check authentication
  const currentUser = JSON.parse(localStorage.getItem('mby_user'));
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  // Name generator for designs
  const adjectives = ['Midnight', 'Urban', 'Neon', 'Quiet', 'After', 'Static', 'Concrete', 'Electric', 'Silent', 'Cosmic', 'Digital', 'Vintage', 'Abstract', 'Retro', 'Modern'];
  const nouns = ['Bloom', 'Pulse', 'Drift', 'Chaos', 'Hours', 'Dreams', 'Rose', 'Wave', 'Echo', 'Shadow', 'Light', 'Storm', 'Flame', 'Mist', 'Void'];

  function generateDesignName() {
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return adj + ' ' + noun;
  }

  // ==========================================
  // localStorage helpers
  // ==========================================
  
  function loadUsers() { try { return JSON.parse(localStorage.getItem('mby_users') || '[]'); } catch (e) { return []; } }
  function saveUsers(users) { localStorage.setItem('mby_users', JSON.stringify(users)); }

  function findUserByEmail(email) {
    const users = loadUsers();
    return users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  // Ensure current user is in mby_users with an id
  function ensureCurrentUserRegistered() {
    const users = loadUsers();
    let existing = findUserByEmail(currentUser.email);
    if (!existing) {
      existing = {
        id: 'u_' + btoa(currentUser.email).replace(/=+$/, '').slice(0, 8),
        name: currentUser.name,
        email: currentUser.email,
        avatar: `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`
      };
      users.push(existing);
      saveUsers(users);
    }
    return existing;
  }

  const currentUserFull = ensureCurrentUserRegistered();

  // --- Load user's designs ---
  function loadUserDesigns() {
    const designsKey = 'mby_designs';
    const allDesigns = JSON.parse(localStorage.getItem(designsKey) || '{}');
    return allDesigns[currentUserFull.id] || [];
  }

  // --- Load saved designs (from community) ---
  function loadSavedDesigns() {
    const savedKey = 'mby_saved_designs';
    const allSaved = JSON.parse(localStorage.getItem(savedKey) || '{}');
    return allSaved[currentUserFull.id] || [];
  }

  // --- Save designs state ---
  function saveUserDesigns(designs) {
    const designsKey = 'mby_designs';
    const allDesigns = JSON.parse(localStorage.getItem(designsKey) || '{}');
    allDesigns[currentUserFull.id] = designs;
    localStorage.setItem(designsKey, JSON.stringify(allDesigns));
  }

  // ==========================================
  // SETUP PROFILE HEADER
  // ==========================================

  function setupProfileHeader() {
    const profileUsername = document.getElementById('profileUsername');
    const profileEmail = document.getElementById('profileEmail');
    const profileAvatar = document.getElementById('profileAvatar');
    const logoutBtn = document.getElementById('logoutBtn');

    profileUsername.textContent = currentUser.name || 'My Profile';
    profileEmail.textContent = currentUser.email;
    profileAvatar.src = currentUserFull.avatar || `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`;
    profileAvatar.alt = currentUser.name;

    logoutBtn.addEventListener('click', () => {
      const confirmed = confirm('Are you sure you want to log out?');
      if (confirmed) {
        localStorage.removeItem('mby_user');
        window.location.href = 'login.html';
      }
    });
  }

  // ==========================================
  // TAB NAVIGATION
  // ==========================================

  function initTabs() {
    const tabButtons = document.querySelectorAll('.profile-tab-btn');
    const tabContents = document.querySelectorAll('.profile-tab-content');

    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabName = btn.dataset.tab;

        tabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        tabContents.forEach(content => content.classList.remove('active'));
        document.getElementById(`tab-${tabName}`).classList.add('active');

        if (tabName === 'orders') renderOrders();
        else if (tabName === 'saved') renderSavedDesigns();
        else if (tabName === 'settings') loadSettings();
        else if (tabName === 'designs') renderDesigns();
      });
    });
  }

  // ==========================================
  // DESIGN MANAGEMENT
  // ==========================================

  function toggleVisibility(designId) {
    const designs = loadUserDesigns();
    const design = designs.find(d => d.id === designId);
    if (!design) return;

    design.visibility = design.visibility === 'public' ? 'private' : 'public';
    saveUserDesigns(designs);
    renderDesigns();
    alert(`Design is now ${design.visibility}!`);
  }

  function addToCart(designId, designName) {
    showSizeSelector(designId, designName, (size) => {
      // Calculate pricing
      const basePrice = 699;
      const unitPrice = calculateUnitPrice(basePrice, size);

      // Add to cart
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      const existing = cart.find(item => item.designId === designId && item.size === size);

      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({
          designId,
          name: designName,
          size,
          quantity: 1,
          basePrice,
          unitPrice
        });
      }
      localStorage.setItem('cart', JSON.stringify(cart));
      alert(`${designName} (${size}) added to cart!`);
    });
  }

  function orderDesign(designId) {
    showSizeSelector(designId, 'Design', (size) => {
      // Calculate pricing
      const basePrice = 699;
      const unitPrice = calculateUnitPrice(basePrice, size);

      // Add to cart
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      const existing = cart.find(item => item.designId === designId && item.size === size);

      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({
          designId,
          name: 'Design',
          size,
          quantity: 1,
          basePrice,
          unitPrice
        });
      }
      localStorage.setItem('cart', JSON.stringify(cart));
      window.location.href = 'cart.html';
    });
  }

  function showSizeSelector(designId, designName, callback) {
    const modal = document.getElementById('sizeModal');
    modal.style.display = 'flex';

    const sizeButtons = modal.querySelectorAll('.size-option-btn');
    sizeButtons.forEach(btn => {
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
    });

    modal.querySelectorAll('.size-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const size = btn.dataset.size;
        modal.style.display = 'none';
        callback(size);
      });
    });
  }

  document.getElementById('closeSizeModal').addEventListener('click', () => {
    document.getElementById('sizeModal').style.display = 'none';
  });

  function deleteDesign(designId) {
    if (!confirm('Delete this design? This cannot be undone.')) return;

    const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');
    const userId = currentUserFull.id;

    if (allDesigns[userId]) {
      allDesigns[userId] = allDesigns[userId].filter(d => d.id !== designId);
      localStorage.setItem('mby_designs', JSON.stringify(allDesigns));
      renderDesigns();
    }
  }

  // ==========================================
  // MY DESIGNS TAB
  // ==========================================

  function renderDesigns() {
    const designGrid = document.getElementById('designShowcaseGrid');
    const emptyState = document.getElementById('emptyStateDesigns');

    const createdDesigns = loadUserDesigns();
    const savedDesigns = loadSavedDesigns();
    const allDesigns = [...createdDesigns, ...savedDesigns];

    if (allDesigns.length === 0) {
      designGrid.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    designGrid.style.display = 'grid';
    emptyState.style.display = 'none';

    designGrid.innerHTML = allDesigns.map(design => {
      const isPublic = !design.visibility || design.visibility === 'public';
      const isSaved = savedDesigns.some(d => d.id === design.id);
      const isCreated = createdDesigns.some(d => d.id === design.id);
      const title = design.name || design.title || generateDesignName();

      return `
        <div class="design-showcase-card">
          <div class="design-image-wrapper">
            <img src="${design.image || design.img}" alt="${title}" class="design-image" 
              onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDMwMCA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjIwIiB5PSIyMCIgd2lkdGg9IjI2MCIgaGVpZ2h0PSIzNjAiIHJ4PSIyNCIgcnk9IjI0Ij48L3JlY3Q+PGNpcmNsZSBjeD0iMTUwIiBjeT0iMjAwIiByPSI0MCI+PC9jaXJjbGU+PC9zdmc+'" />
            ${isPublic ? '<span class="visibility-badge public">Public</span>' : '<span class="visibility-badge private">Private</span>'}
            ${isSaved ? '<span class="saved-badge">Saved</span>' : ''}
          </div>
          <div class="design-card-content">
            <h3 class="design-title">${title}</h3>
            <div class="design-card-actions">
              ${isCreated ? `<button class="btn btn-sm ${isPublic ? 'btn-secondary' : 'btn-primary'}" onclick="toggleVisibility('${design.id}')">${isPublic ? 'Make Private' : 'Make Public'}</button>` : ''}
              <button class="btn btn-sm btn-secondary" onclick="addToCart('${design.id}', '${title}')">Add to Cart</button>
              <button class="btn btn-sm btn-primary" onclick="orderDesign('${design.id}')">Order</button>
              <button class="btn btn-sm btn-destructive" onclick="deleteDesign('${design.id}')">Delete</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ==========================================
  // MY ORDERS TAB
  // ==========================================

  function renderOrders() {
    const ordersGrid = document.getElementById('ordersGrid');
    const emptyState = document.getElementById('emptyStateOrders');

    const orders = JSON.parse(localStorage.getItem('mby_orders') || '[]');

    if (orders.length === 0) {
      ordersGrid.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    ordersGrid.style.display = 'grid';
    emptyState.style.display = 'none';

    orders.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    ordersGrid.innerHTML = orders.map(order => {
      const orderDate = new Date(order.date || Date.now());
      const formattedDate = orderDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      const items = order.items || [];
      
      // Calculate total: use order.total if valid, otherwise compute from items
      let total = 0;
      if (typeof order.total === 'number' && order.total > 0 && !isNaN(order.total)) {
        total = order.total;
      } else {
        // Fallback: sum unitPrice × quantity for each item (read-only calculation)
        total = items.reduce((sum, item) => {
          const unitPrice = parseInt(item.unitPrice) || 0;
          const quantity = parseInt(item.quantity) || 0;
          return sum + (unitPrice * quantity);
        }, 0);
      }

      return `
        <div class="order-card">
          <div class="order-header">
            <div>
              <h3 class="order-id">Order #${order.id || Math.random().toString(36).substr(2, 9).toUpperCase()}</h3>
              <p class="order-date">${formattedDate}</p>
            </div>
            <span class="order-status ${order.status || 'pending'}">${order.status || 'Pending'}</span>
          </div>
          <div class="order-items">
            ${items.map(item => {
              // Safely coerce unitPrice and quantity to numbers
              const unitPrice = parseInt(item.unitPrice) || 0;
              const quantity = parseInt(item.quantity) || 1;
              const itemTotal = unitPrice * quantity;
              
              // Guard against NaN
              const displayPrice = isNaN(itemTotal) ? '₹0' : `₹${itemTotal.toLocaleString('en-IN')}`;
              
              return `<div class="order-item"><span>${item.title || item.name || 'Design'} (${item.size || 'N/A'})</span><span>${displayPrice}</span></div>`;
            }).join('')}
          </div>
          <div class="order-footer"><strong>Total: ${isNaN(total) ? '₹0' : `₹${total.toLocaleString('en-IN')}`}</strong></div>
        </div>
      `;
    }).join('');
  }

  // ==========================================
  // SAVED DESIGNS TAB
  // ==========================================

  function renderSavedDesigns() {
    const savedGrid = document.getElementById('savedDesignsGrid');
    const emptyState = document.getElementById('emptyStateSaved');

    const savedDesigns = loadSavedDesigns();

    if (savedDesigns.length === 0) {
      savedGrid.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    savedGrid.style.display = 'grid';
    emptyState.style.display = 'none';

    savedGrid.innerHTML = savedDesigns.map(design => {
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
    }).join('');
  }

  // ==========================================
  // ACCOUNT SETTINGS TAB
  // ==========================================

  function loadSettings() {
    const settingsEmail = document.getElementById('settingsEmail');
    const settingsName = document.getElementById('settingsName');

    settingsEmail.value = currentUser.email;
    settingsName.value = currentUser.name || '';

    const updateBtn = document.getElementById('updateProfileBtn');
    const saveBtn = document.getElementById('savePreferencesBtn');
    const deleteBtn = document.getElementById('deleteAccountBtn');
    
    updateBtn.onclick = updateProfile;
    saveBtn.onclick = savePreferences;
    deleteBtn.onclick = deleteAccount;
  }

  function updateProfile() {
    const newName = document.getElementById('settingsName').value.trim();

    if (!newName) {
      alert('Please enter a name');
      return;
    }

    currentUser.name = newName;
    localStorage.setItem('mby_user', JSON.stringify(currentUser));

    const users = loadUsers();
    const userIndex = users.findIndex(u => u.email === currentUser.email);
    if (userIndex !== -1) {
      users[userIndex].name = newName;
      saveUsers(users);
    }

    alert('Profile updated successfully!');
    setupProfileHeader();
  }

  function savePreferences() {
    const emailNotifications = document.getElementById('emailNotifications').checked;
    const orderUpdates = document.getElementById('orderUpdates').checked;
    const marketingEmails = document.getElementById('marketingEmails').checked;

    const preferences = { emailNotifications, orderUpdates, marketingEmails };
    localStorage.setItem('mby_preferences_' + currentUser.email, JSON.stringify(preferences));
    alert('Preferences saved successfully!');
  }

  function deleteAccount() {
    const confirmed = confirm('Delete your account? This cannot be undone. All your designs and orders will be permanently deleted.');
    if (!confirmed) return;

    localStorage.removeItem('mby_user');
    localStorage.removeItem('mby_following');
    localStorage.removeItem('mby_followers');
    alert('Your account has been deleted. Redirecting to login...');
    window.location.href = 'login.html';
  }

  // ==========================================
  // MAKE FUNCTIONS GLOBAL
  // ==========================================

  window.toggleVisibility = toggleVisibility;
  window.addToCart = addToCart;
  window.orderDesign = orderDesign;
  window.deleteDesign = deleteDesign;

  // ==========================================
  // INIT
  // ==========================================

  setupProfileHeader();
  initTabs();
  renderDesigns();

})();


