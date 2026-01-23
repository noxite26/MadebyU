// profile.js — Personal design showcase
// Shows logged-in user's own designs (created + saved)
// Features: visibility toggle, add to cart, order functionality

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

  // --- localStorage helpers ---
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

  // Get all user designs (created + saved)
  const createdDesigns = loadUserDesigns();
  const savedDesigns = loadSavedDesigns();
  const allDesigns = [...createdDesigns, ...savedDesigns];

  // DOM refs
  const profileUsername = document.getElementById('profileUsername');
  const profileAvatar = document.getElementById('profileAvatar');
  const logoutBtn = document.getElementById('logoutBtn');
  const designGrid = document.getElementById('designShowcaseGrid');
  const emptyState = document.getElementById('emptyState');

  // Set username and avatar
  profileUsername.textContent = `${currentUser.name}'s Designs`;
  profileAvatar.src = currentUserFull.avatar || `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`;
  profileAvatar.alt = currentUser.name;

  // Logout handler
  logoutBtn.addEventListener('click', () => {
    const confirmed = confirm('Are you sure you want to log out?');
    if (confirmed) {
      localStorage.removeItem('mby_user');
      window.location.href = 'login.html';
    }
  });

  // --- Design actions ---

  // Toggle visibility
  function toggleVisibility(designId) {
    const designs = loadUserDesigns();
    const design = designs.find(d => d.id === designId);
    if (!design) return;

    design.visibility = design.visibility === 'public' ? 'private' : 'public';
    saveUserDesigns(designs);
    renderDesigns();

    const newStatus = design.visibility === 'public' ? 'public' : 'private';
    alert(`Design is now ${newStatus}!`);
  }

  // Add to cart with size selector
  function addToCart(designId, designName) {
    showSizeSelector(designId, designName, (size) => {
      const cart = JSON.parse(localStorage.getItem('mby_cart') || '[]');
      const existing = cart.find(item => item.designId === designId && item.size === size);

      if (existing) {
        existing.quantity += 1;
        alert(`Added another ${designName} (${size}) to cart! Quantity: ${existing.quantity}`);
      } else {
        cart.push({ designId, size, quantity: 1, name: designName });
        alert(`${designName} (${size}) added to cart!`);
      }

      localStorage.setItem('mby_cart', JSON.stringify(cart));
    });
  }

  // Order design
  function orderDesign(designId) {
    showSizeSelector(designId, 'Design', (size) => {
      const cart = JSON.parse(localStorage.getItem('mby_cart') || '[]');
      const existing = cart.find(item => item.designId === designId && item.size === size);

      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({ designId, size, quantity: 1, name: 'Design' });
      }

      localStorage.setItem('mby_cart', JSON.stringify(cart));
      window.location.href = 'cart.html';
    });
  }

  // Size selector modal
  function showSizeSelector(designId, designName, callback) {
    const modal = document.getElementById('sizeModal');
    modal.style.display = 'flex';

    const sizeButtons = modal.querySelectorAll('.size-option-btn');

    // Remove previous listeners
    sizeButtons.forEach(btn => {
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
    });

    // Add new listeners
    modal.querySelectorAll('.size-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const size = btn.dataset.size;
        modal.style.display = 'none';
        callback(size);
      });
    });
  }

  // Close size modal
  document.getElementById('closeSizeModal').addEventListener('click', () => {
    document.getElementById('sizeModal').style.display = 'none';
  });

  // --- Render designs ---
  function renderDesigns() {
    // Reload designs from localStorage to get latest state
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
              ${isCreated ? `
                <button class="btn btn-sm ${isPublic ? 'btn-secondary' : 'btn-primary'}" onclick="toggleVisibility('${design.id}')">
                  ${isPublic ? 'Make Private' : 'Make Public'}
                </button>
              ` : ''}
              <button class="btn btn-sm btn-secondary" onclick="addToCart('${design.id}', '${title}')">
                Add to Cart
              </button>
              <button class="btn btn-sm btn-primary" onclick="orderDesign('${design.id}')">
                Order
              </button>
              <button class="btn btn-sm btn-secondary" style="background:#ff4444;color:white;border-color:#ff4444" onclick="deleteDesign('${design.id}')">
                Delete
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Delete design function
  function deleteDesign(designId) {
    if (!confirm('Are you sure you want to delete this design? This cannot be undone.')) {
      return;
    }

    const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');
    const userId = currentUserFull.id;

    if (allDesigns[userId]) {
      allDesigns[userId] = allDesigns[userId].filter(d => d.id !== designId);
      localStorage.setItem('mby_designs', JSON.stringify(allDesigns));
      renderDesigns(); // Re-render to show updated list
    }
  }

  // Make functions globally accessible
  window.toggleVisibility = toggleVisibility;
  window.addToCart = addToCart;
  window.orderDesign = orderDesign;
  window.deleteDesign = deleteDesign;

  // Initial render
  renderDesigns();

})();
