// creator-profile.js — Creator profile showcase (separate from buyer account)
// Displays public creator information and their published designs
// Features: view designs, add to cart, follow/unfollow creator
// IMPORTANT: Keeps creator profile data completely separate from user account data

(function () {
  // Get creator ID from URL parameter
  const urlParams = new URLSearchParams(window.location.search);
  const creatorId = decodeURIComponent(urlParams.get('user'));
  
  if (!creatorId) {
    window.location.href = 'community.html';
    return;
  }

  // Check if current user is logged in (optional for viewing creator profiles)
  const currentUser = JSON.parse(localStorage.getItem('mby_user'));
  const currentUserFull = currentUser ? ensureCurrentUserRegistered() : null;

  // ==========================================
  // CREATOR DATA FUNCTIONS (Separate from user account)
  // ==========================================

  function loadCreators() {
    try { return JSON.parse(localStorage.getItem('mby_users') || '[]'); } catch (e) { return []; }
  }

  function findCreator(id) {
    const creators = loadCreators();
    return creators.find(c => c.id === id);
  }

  function ensureCurrentUserRegistered() {
    const users = loadCreators();
    let existing = users.find(u => u.email && u.email.toLowerCase() === currentUser.email.toLowerCase());
    if (!existing) {
      existing = {
        id: 'u_' + btoa(currentUser.email).replace(/=+$/, '').slice(0, 8),
        name: currentUser.name,
        email: currentUser.email,
        avatar: `https://i.pravatar.cc/150?u=${encodeURIComponent(currentUser.email)}`
      };
      users.push(existing);
      localStorage.setItem('mby_users', JSON.stringify(users));
    }
    return existing;
  }

  // ==========================================
  // FOLLOWER MANAGEMENT (Creator-specific)
  // ==========================================

  function getFollowersMap() {
    try { return JSON.parse(localStorage.getItem('mby_followers') || '{}'); } catch (e) { return {}; }
  }

  function setFollowersMap(map) {
    localStorage.setItem('mby_followers', JSON.stringify(map));
  }

  function getFollowing() {
    if (!currentUserFull) return [];
    try { return JSON.parse(localStorage.getItem('mby_following') || '[]'); } catch (e) { return []; }
  }

  function setFollowing(arr) {
    localStorage.setItem('mby_following', JSON.stringify(arr));
  }

  function isFollowingCreator(creatorId) {
    if (!currentUserFull) return false;
    return getFollowing().includes(creatorId);
  }

  function toggleFollowCreator(creatorId) {
    if (!currentUserFull) {
      alert('Please log in to follow creators');
      window.location.href = 'login.html';
      return;
    }

    const following = getFollowing();
    const idx = following.indexOf(creatorId);
    
    if (idx === -1) {
      // Follow
      following.push(creatorId);
      updateFollowersCount(creatorId, true);
    } else {
      // Unfollow
      following.splice(idx, 1);
      updateFollowersCount(creatorId, false);
    }

    setFollowing(following);
    updateFollowButton();
    updateFollowerCount();
  }

  function updateFollowersCount(creatorId, isFollowing) {
    const map = getFollowersMap();
    const email = currentUserFull.email;
    map[creatorId] = map[creatorId] || [];

    const idx = map[creatorId].indexOf(email);
    if (isFollowing && idx === -1) {
      map[creatorId].push(email);
    } else if (!isFollowing && idx !== -1) {
      map[creatorId].splice(idx, 1);
    }

    setFollowersMap(map);
  }

  // ==========================================
  // CREATOR DESIGN FUNCTIONS (Separate from user account)
  // ==========================================

  function loadCreatorDesigns(creatorId) {
    try {
      const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');
      // Return only public designs from the creator
      return (allDesigns[creatorId] || []).filter(d => !d.visibility || d.visibility === 'public');
    } catch (e) {
      return [];
    }
  }

  // External designs function (from community.js)
  function getExternalDesignsForCreator(creatorId) {
    const externalImages = [
      '1.jpg', '2.png', '3.png', '4.png', '5.png', '6.png', '7.png', '8.png', '9.jpg',
      '10.png', '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.png',
      '18.jpg', '19.jpg', '20.png', '21.jpg', '22.jpg', '23.png', '24.png', '25.png',
      '26.png', '27.png'
    ];

    const designs = [];
    externalImages.forEach((img, i) => {
      designs.push({
        id: `ext_${i + 1}`,
        title: generateDesignName(),
        img: `GRT-shirt/${img}`,
        creator: creatorId
      });
    });

    return designs.slice(0, 8); // Return first 8 for profile
  }

  function generateDesignName() {
    const adjectives = ['Midnight', 'Urban', 'Neon', 'Quiet', 'After', 'Static', 'Concrete', 'Electric', 'Silent', 'Cosmic', 'Digital', 'Vintage', 'Abstract', 'Retro', 'Modern'];
    const nouns = ['Bloom', 'Pulse', 'Drift', 'Chaos', 'Hours', 'Dreams', 'Rose', 'Wave', 'Echo', 'Shadow', 'Light', 'Storm', 'Flame', 'Mist', 'Void'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return adj + ' ' + noun;
  }

  function calculatePrice(size) {
    const basePrice = 699;
    const sizeAddons = {
      'S': 0, 'M': 0, 'L': 0,
      'XS': -50, 'XL': 100, 'XXL': 200
    };
    return basePrice + (sizeAddons[size] || 0);
  }

  function formatPrice(amount) {
    return '₹' + amount.toLocaleString('en-IN');
  }

  // ==========================================
  // CART FUNCTIONS
  // ==========================================

  function getCart() {
    return JSON.parse(localStorage.getItem('mby_cart') || '[]');
  }

  function saveCart(cart) {
    localStorage.setItem('mby_cart', JSON.stringify(cart));
  }

  function addDesignToCart(designId, designName, size, quantity) {
    const cart = getCart();
    const existing = cart.find(item => item.designId === designId && item.size === size);

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({
        designId,
        size,
        quantity,
        name: designName,
        price: calculatePrice(size)
      });
    }

    saveCart(cart);
    return true;
  }

  // ==========================================
  // DOM & INITIALIZATION
  // ==========================================

  const creator = findCreator(creatorId);

  if (!creator) {
    document.querySelector('main').innerHTML = `
      <div style="text-align: center; padding: 60px 20px;">
        <h2>Creator not found</h2>
        <p>This creator profile doesn't exist.</p>
        <a href="community.html" class="btn btn-primary" style="margin-top: 20px;">Back to Community</a>
      </div>
    `;
    return;
  }

  // DOM references
  const creatorAvatar = document.getElementById('creatorAvatar');
  const creatorName = document.getElementById('creatorName');
  const creatorBio = document.getElementById('creatorBio');
  const followerCountEl = document.getElementById('followerCount');
  const designCountEl = document.getElementById('designCount');
  const saleCountEl = document.getElementById('saleCount');
  const followBtn = document.getElementById('followBtn');
  const followBtnAbout = document.getElementById('followBtnAbout');
  const creatorDesignGrid = document.getElementById('creatorDesignGrid');
  const noDesignsState = document.getElementById('noDesignsState');
  const sizeModal = document.getElementById('sizeModal');
  const closeSizeModal = document.getElementById('closeSizeModal');

  // Set creator header info
  creatorAvatar.src = creator.avatar || `https://i.pravatar.cc/150?u=${encodeURIComponent(creator.id)}`;
  creatorAvatar.alt = creator.name;
  creatorName.textContent = creator.name;
  creatorBio.textContent = creator.email || 'Independent Creator';

  // Update follower count
  function updateFollowerCount() {
    const map = getFollowersMap();
    const count = (map[creatorId] || []).length;
    followerCountEl.textContent = count;
  }

  updateFollowerCount();

  // Update follow button state
  function updateFollowButton() {
    const isFollowing = isFollowingCreator(creatorId);
    if (isFollowing) {
      followBtn.classList.add('active');
      followBtn.querySelector('.follow-btn-text').textContent = '✓ Following';
      followBtnAbout.classList.add('active');
      followBtnAbout.textContent = '✓ Following';
    } else {
      followBtn.classList.remove('active');
      followBtn.querySelector('.follow-btn-text').textContent = 'Follow Creator';
      followBtnAbout.classList.remove('active');
      followBtnAbout.textContent = 'Follow to see updates';
    }
  }

  updateFollowButton();

  // Follow button handler
  followBtn.addEventListener('click', () => toggleFollowCreator(creatorId));
  followBtnAbout.addEventListener('click', () => toggleFollowCreator(creatorId));

  // ==========================================
  // RENDER CREATOR DESIGNS
  // ==========================================

  function renderCreatorDesigns() {
    // Load creator's public designs
    const creatorDesigns = loadCreatorDesigns(creatorId);
    const externalDesigns = getExternalDesignsForCreator(creatorId);
    const allDesigns = [...externalDesigns, ...creatorDesigns];

    designCountEl.textContent = allDesigns.length;
    saleCountEl.textContent = Math.floor(Math.random() * 500) + 50; // Mock sales count

    if (allDesigns.length === 0) {
      creatorDesignGrid.style.display = 'none';
      noDesignsState.style.display = 'block';
      return;
    }

    creatorDesignGrid.style.display = 'grid';
    noDesignsState.style.display = 'none';

    creatorDesignGrid.innerHTML = allDesigns.map((design, idx) => {
      const defaultSize = 'M';
      const defaultPrice = calculatePrice(defaultSize);
      const title = design.title || design.name || generateDesignName();
      const likes = Math.floor(Math.random() * 500) + 50;

      return `
        <div class="creator-design-card" data-design-id="${design.id}">
          <div class="creator-design-image-wrapper">
            <img src="${design.image || design.img}" alt="${title}" class="creator-design-image"
              onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDMwMCA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSIyMCIgeT0iMjAiIHdpZHRoPSIyNjAiIGhlaWdodD0iMzYwIiByeD0iMjAiLz48Y2lyY2xlIGN4PSIxNTAiIGN5PSIyMDAiIHI9IjQwIi8+PC9zdmc+'" />
          </div>

          <div class="creator-design-info">
            <h3 class="creator-design-title">${title}</h3>
            <div class="creator-design-stats">
              <span class="design-stat">❤️ ${likes}</span>
            </div>
            <div class="creator-design-price">${formatPrice(defaultPrice)}</div>

            <div class="creator-design-controls">
              <select class="size-select-dropdown" data-design-id="${design.id}">
                <option value="XS">XS</option>
                <option value="S">S</option>
                <option value="M" selected>M</option>
                <option value="L">L</option>
                <option value="XL">XL</option>
                <option value="XXL">XXL</option>
              </select>
              <input type="number" class="quantity-input" value="1" min="1" max="99" data-design-id="${design.id}" />
              <button class="btn btn-primary add-to-cart-btn" data-design-id="${design.id}" data-design-name="${title}">
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach event listeners
    attachDesignCardListeners();
  }

  function attachDesignCardListeners() {
    // Size selector change - update price
    document.querySelectorAll('.size-select-dropdown').forEach(select => {
      select.addEventListener('change', (e) => {
        const designCard = e.target.closest('.creator-design-card');
        const priceEl = designCard.querySelector('.creator-design-price');
        const price = calculatePrice(e.target.value);
        priceEl.textContent = formatPrice(price);
      });
    });

    // Add to cart button
    document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const designCard = e.target.closest('.creator-design-card');
        const designId = designCard.dataset.designId;
        const designName = designCard.querySelector('.creator-design-title').textContent;
        const sizeSelect = designCard.querySelector('.size-select-dropdown');
        const qtyInput = designCard.querySelector('.quantity-input');

        const size = sizeSelect.value;
        const quantity = parseInt(qtyInput.value) || 1;

        if (quantity < 1 || quantity > 99) {
          alert('Quantity must be between 1 and 99');
          return;
        }

        addDesignToCart(designId, designName, size, quantity);
        alert(`Added ${quantity}x ${designName} (${size}) to cart!`);
        qtyInput.value = 1;
      });
    });
  }

  // Close size modal
  closeSizeModal.addEventListener('click', () => {
    sizeModal.style.display = 'none';
  });

  sizeModal.addEventListener('click', (e) => {
    if (e.target === sizeModal) {
      sizeModal.style.display = 'none';
    }
  });

  // Initial render
  renderCreatorDesigns();

})();
