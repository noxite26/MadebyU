// community.js — Frontend-only mock community feed
// Responsibilities:
// - Protect page for authenticated users (mocked via localStorage)
// - Render mock trending, feed, and suggestions
// - Handle follow/unfollow stored in localStorage
// - Open design modal and handle "Order" flow by setting selected design in localStorage

(function () {
  // Name generator for designs
  const adjectives = ['Midnight', 'Urban', 'Neon', 'Quiet', 'After', 'Static', 'Concrete', 'Electric', 'Silent', 'Cosmic', 'Digital', 'Vintage', 'Abstract', 'Retro', 'Modern'];
  const nouns = ['Bloom', 'Pulse', 'Drift', 'Chaos', 'Hours', 'Dreams', 'Rose', 'Wave', 'Echo', 'Shadow', 'Light', 'Storm', 'Flame', 'Mist', 'Void'];

  function generateDesignName() {
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return adj + ' ' + noun;
  }

  // Helpers

  // Logout function
  window.logout = function () {
    localStorage.removeItem('mby_user');
    localStorage.removeItem('mby_following');
    localStorage.setItem('mby_cart', '[]');
    window.location.href = 'login.html';
  };

  // Check authentication
  const currentUser = JSON.parse(localStorage.getItem('mby_user'));
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  // --- localStorage helpers for users ---
  function loadUsers() { try { return JSON.parse(localStorage.getItem('mby_users') || '[]'); } catch (e) { return []; } }
  function saveUsers(users) { localStorage.setItem('mby_users', JSON.stringify(users)); }

  // Migration: Assign deterministic ids to users without them. Idempotent.
  function migrateUsers() {
    const users = loadUsers();
    let changed = false;
    users.forEach(u => {
      if (!u.id) {
        u.id = 'u_' + btoa(u.email || u.name).replace(/=+$/, '').slice(0, 8);
        changed = true;
      }
    });
    if (changed) saveUsers(users);
  }
  migrateUsers(); // Run once per load

  // Ensure current user has an id and is in mby_users
  function ensureCurrentUserInUsers() {
    const users = loadUsers();
    let existing = users.find(u => u.email === currentUser.email);
    if (!existing) {
      existing = { id: 'u_' + btoa(currentUser.email).replace(/=+$/, '').slice(0, 8), name: currentUser.name, email: currentUser.email, avatar: `https://i.pravatar.cc/80?u=${encodeURIComponent(currentUser.email)}` };
      users.push(existing);
      saveUsers(users);
    }
    return existing;
  }
  const currentUserFull = ensureCurrentUserInUsers();

  // Set sidebar profile info
  const sidebarAvatar = document.getElementById('sidebarAvatar');
  const sidebarName = document.getElementById('sidebarName');
  if (sidebarAvatar && sidebarName) {
    sidebarAvatar.src = currentUserFull.avatar || `https://i.pravatar.cc/80?u=${encodeURIComponent(currentUser.email)}`;
    sidebarName.textContent = currentUser.name;
  }

  // Get creators from mby_users (all users are creators for now)
  function getCreators() {
    const users = loadUsers();
    // Always ensure we have some default creators besides the current user
    const defaults = [
      { id: 'c_alex', name: 'alex.studio', email: 'alex@example.com', avatar: 'https://i.pravatar.cc/80?img=12' },
      { id: 'c_tess', name: 'tess.creates', email: 'tess@example.com', avatar: 'https://i.pravatar.cc/80?img=18' },
      { id: 'c_mai', name: 'maidesigns', email: 'mai@example.com', avatar: 'https://i.pravatar.cc/80?img=24' },
      { id: 'c_jo', name: 'jo_draws', email: 'jo@example.com', avatar: 'https://i.pravatar.cc/80?img=32' }
    ];

    // Add defaults if they don't exist
    let changed = false;
    defaults.forEach(def => {
      if (!users.find(u => u.id === def.id)) {
        users.push(def);
        changed = true;
      }
    });
    if (changed) saveUsers(users);

    return users;
  }
  const creators = getCreators();

  // External designs from GRT-shirt folder - assign to creators (excluding current user)
  function getExternalDesigns() {
    const externalImages = [
      '1.jpg', '2.png', '3.png', '4.png', '5.png', '6.png', '7.png', '8.png', '9.jpg',
      '10.png', '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.png',
      '18.jpg', '19.jpg', '20.png', '21.jpg', '22.jpg', '23.png', '24.png', '25.png',
      '26.png', '27.png'
    ];

    // Get creators excluding current user
    const otherCreators = creators.filter(c => c.id !== currentUserFull.id);

    // If no other creators, don't create designs (shouldn't happen with defaults)
    if (otherCreators.length === 0) return [];

    // Distribute designs across other creators only
    const designs = [];
    externalImages.forEach((img, i) => {
      const creatorIndex = i % otherCreators.length;
      const creator = otherCreators[creatorIndex];
      designs.push({
        id: `ext_${i + 1}`,
        title: generateDesignName(),
        img: `GRT-shirt/${img}`,
        creator: creator.id
      });
    });
    return designs;
  }

  const externalDesigns = getExternalDesigns();

  // Mock data — now using real creator ids from external designs
  const designs = externalDesigns.slice(0, 8); // Use first 8 external designs for mock data

  const posts = designs.slice(0, 4).map((d, i) => ({
    id: `p${i + 1}`,
    userId: d.creator,
    designId: d.id,
    text: [
      'Just dropped a new design — loving the colors!',
      'Experimenting with new styles and patterns.',
      'Retro vibes for summer merch.',
      'Minimal lines, huge impact.'
    ][i]
  }));

  // Persisted states
  const followingKey = 'mby_following';
  const likesKey = 'mby_likes';

  function getFollowing() {
    return JSON.parse(localStorage.getItem(followingKey) || '[]');
  }

  function setFollowing(arr) {
    localStorage.setItem(followingKey, JSON.stringify(arr));
  }

  function toggleFollow(creatorId) {
    const f = getFollowing();
    const idx = f.indexOf(creatorId);
    if (idx === -1) {
      f.push(creatorId);
    } else {
      f.splice(idx, 1);
    }
    setFollowing(f);
    renderFollowing();
    renderFeed();
    renderSuggested();
  }

  // Cart helper functions
  function getCart() {
    return JSON.parse(localStorage.getItem('mby_cart') || '[]');
  }

  function saveCart(cart) {
    localStorage.setItem('mby_cart', JSON.stringify(cart));
  }

  function showSizeSelector(designId, designName, callback) {
    const modal = document.getElementById('sizeModal');
    modal.style.display = 'block';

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

  function addDesignToCart(designId, size, designName) {
    const cart = getCart();
    const existing = cart.find(item => item.designId === designId && item.size === size);

    if (existing) {
      existing.quantity += 1;
      alert(`Added another ${designName} (${size}) to cart! Quantity: ${existing.quantity}`);
    } else {
      cart.push({
        designId,
        size,
        quantity: 1,
        name: designName
      });
      alert(`${designName} (${size}) added to cart!`);
    }

    saveCart(cart);
  }

  // Close size modal
  document.getElementById('closeSizeModal').addEventListener('click', () => {
    document.getElementById('sizeModal').style.display = 'none';
  });

  // Maintain a followers map for simple follower counts and profile pages.
  // Structure: { [creatorId]: [email1, email2, ...] }
  function getFollowersMap() {
    try { return JSON.parse(localStorage.getItem('mby_followers') || '{}'); } catch (e) { return {}; }
  }
  function setFollowersMap(m) { localStorage.setItem('mby_followers', JSON.stringify(m)); }

  // Update followers map whenever current user follows/unfollows someone
  function updateFollowersMap(creatorId, isNowFollowing) {
    const map = getFollowersMap();
    const email = currentUser.email;
    map[creatorId] = map[creatorId] || [];
    const idx = map[creatorId].indexOf(email);
    if (isNowFollowing && idx === -1) {
      map[creatorId].push(email);
    } else if (!isNowFollowing && idx !== -1) {
      map[creatorId].splice(idx, 1);
    }
    setFollowersMap(map);
  }

  // Render helpers
  function resolveCreator(id) {
    return creators.find(c => c.id === id) || { id: id, name: id, avatar: '' };
  }

  // Navigate to a creator's profile page. Centralized helper to keep navigation
  // logic in one place and ensure URL encoding.
  function goToProfile(creatorId) {
    window.location.href = `profile.html?user=${encodeURIComponent(creatorId)}`;
  }

  function renderTrending() {
    // Exclude designs created by current user
    const trendingDesigns = designs.filter(d => d.creator !== currentUserFull.id).slice(0, 3);
    const container = document.getElementById('trendingList');
    if (!container) return;
    if (!trendingDesigns.length) {
      console.warn('No trending designs to render');
      container.innerHTML = '<p>No trending designs yet.</p>';
      return;
    }
    container.innerHTML = trendingDesigns.map(d => {
      const c = resolveCreator(d.creator);
      return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
        <img src="${d.img}" alt="${d.title}" style="width:56px;height:72px;object-fit:cover;border-radius:8px" onerror="console.warn('Failed to load image: ${d.img}'); this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTYiIGhlaWdodD0iNzIiIHZpZXdCb3g9IjAgMCA1NiA3MiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZGRkIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjY0IiByeD0iOCIgcnk9IjgiPjwvcmVjdD48Y2lyY2xlIGN4PSIyOCIgY3k9IjM2IiBy0iMTIiPjwvY2lyY2xlPjwvc3ZnPg==';" />
        <div>
          <div style="font-weight:600">${d.title}</div>
          <div style="font-size:13px;color:#666">by <a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></div>
        </div>
      </div>`;
    }).join('');
  }

  function renderTrendingDesigns() {
    // Exclude designs created by current user and only show public
    const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');
    const publicDesigns = [];
    for (const userId in allDesigns) {
      if (userId !== currentUserFull.id) {
        publicDesigns.push(...allDesigns[userId].filter(d => d.visibility === 'public'));
      }
    }
    const trendingDesigns = [...publicDesigns, ...designs.filter(d => d.creator !== currentUserFull.id)].slice(0, 6);
    const row = document.getElementById('trendingDesigns');
    if (!row) return;
    if (!trendingDesigns.length) {
      console.warn('No trending designs to render');
      row.innerHTML = '<p>No trending designs available.</p>';
      return;
    }
    row.innerHTML = trendingDesigns.map(d => {
      const c = resolveCreator(d.creator || d.id.split('_')[0].replace('u_', ''));
      return `<div class="trend-card" data-id="${d.id}" style="min-width:280px;max-width:280px;margin-right:16px;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.08);transition:transform 0.2s ease,box-shadow 0.2s ease">
        <img src="${d.image || d.img}" alt="${d.title || d.name}" style="width:100%;height:320px;object-fit:cover;display:block;cursor:pointer" onerror="console.warn('Failed to load image: ${d.image || d.img}'); this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjgwIiBoZWlnaHQ9IjMyMCIgdmlld0JveD0iMCAwIDI4MCAzMjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSIyMCIgeT0iMjAiIHdpZHRoPSIyNDAiIGhlaWdodD0iMjgwIiByeD0iMjAiLz48Y2lyY2xlIGN4PSIxNDAiIGN5PSIxNjAiIHI9IjQwIi8+PC9zdmc+';" />
        <div style="padding:20px">
          <h3 style="margin:0 0 4px 0;font-size:20px;font-weight:700;color:#1a1a1a">${d.title || d.name}</h3>
          <div style="font-size:14px;color:#888;margin-bottom:12px">${c.name}</div>
          <div style="font-size:24px;font-weight:700;color:#1a1a1a;margin-bottom:16px">₹2,499</div>
          <div style="display:flex;gap:10px">
            <button class="btn btn-secondary" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:12px;border-radius:12px;font-size:15px;font-weight:600" data-like-design="${d.id}">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
              Like
            </button>
            <button class="btn btn-primary" style="flex:1;padding:12px;border-radius:12px;font-size:15px;font-weight:600" data-cart-design="${d.id}" data-design-name="${d.title || d.name}">Add to Cart</button>
          </div>
        </div>
      </div>`;
    }).join('');

    // Bind add to cart buttons
    row.querySelectorAll('[data-cart-design]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const designId = e.currentTarget.dataset.cartDesign;
        const designName = e.currentTarget.dataset.designName;
        showSizeSelector(designId, designName, (size) => {
          addDesignToCart(designId, size, designName);
        });
      });
    });

    // Bind like buttons
    row.querySelectorAll('[data-like-design]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const designId = e.currentTarget.dataset.likeDesign;
        // Toggle like state
        const svg = btn.querySelector('svg');
        if (svg.getAttribute('fill') === 'currentColor') {
          svg.setAttribute('fill', 'none');
          btn.style.color = '';
        } else {
          svg.setAttribute('fill', 'currentColor');
          btn.style.color = '#ff4444';
        }
      });
    });

    // click to open — ignore clicks on internal links (profile anchors)
    row.querySelectorAll('.trend-card').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest && e.target.closest('a')) return; // let anchors handle navigation
        openDesignModal(el.dataset.id);
      });
    });
  }

  function renderFeed() {
    const feed = document.getElementById('feed');
    if (!feed) return;
    if (!posts.length) {
      console.warn('No posts to render');
      feed.innerHTML = '<p>No posts yet. Follow some creators to see their designs!</p>';
      return;
    }
    const following = getFollowing();

    // Show all posts but highlight followed creators
    feed.innerHTML = posts.map(post => {
      const creator = resolveCreator(post.userId);
      const design = designs.find(d => d.id === post.designId) || {};
      const isFollowing = following.includes(creator.id);
      return `<article class="post-card" style="display:flex;gap:16px;padding:16px;border-radius:12px;margin-bottom:12px;background:#fff;border:1px solid #e8e8e8;box-shadow:0 2px 6px rgba(0,0,0,0.04);align-items:flex-start">
        <img src="${design.img}" alt="${design.title}" style="width:80px;height:80px;object-fit:cover;border-radius:10px;cursor:pointer;flex-shrink:0" data-design="${design.id}" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZGRkIiBzdHJva2Utd2lkdGg9IjIiPjxyZWN0IHg9IjEwIiB5PSIxMCIgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiByeD0iMTAiLz48Y2lyY2xlIGN4PSI0MCIgY3k9IjQwIiByPSIxNSIvPjwvc3ZnPg=='" />
        <div style="flex:1;min-width:0">
          <h3 style="margin:0 0 4px 0;font-size:16px;font-weight:700;color:#1a1a1a">${design.title}</h3>
          <div style="font-size:13px;color:#21c1c4;margin-bottom:4px">by <a href="profile.html?user=${encodeURIComponent(creator.id)}" style="color:#21c1c4;text-decoration:none;font-weight:600">${creator.name}</a></div>
          <p style="font-size:13px;color:#666;margin:0 0 6px 0;line-height:1.4">${post.text}</p>
          <div style="font-size:16px;font-weight:700;color:#1a1a1a">₹2,499</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;align-items:stretch;min-width:120px">
          <button class="btn ${isFollowing ? 'btn-primary' : 'btn-primary'}" data-creator="${creator.id}" style="padding:8px 16px;border-radius:8px;white-space:nowrap;font-size:14px;font-weight:600">${isFollowing ? 'Following' : 'Follow'}</button>
          <button class="btn btn-secondary" style="display:flex;align-items:center;justify-content:center;gap:4px;padding:8px 16px;border-radius:8px;font-size:14px;font-weight:600" data-like-post="${post.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
            Like
          </button>
          <button class="btn btn-primary" style="padding:8px 16px;border-radius:8px;font-size:14px;font-weight:600" data-cart-design="${design.id}" data-design-name="${design.title}">Add to Cart</button>
        </div>
      </article>`;
    }).join('');

    // Bind interactions
    feed.querySelectorAll('.btn-follow').forEach(b => {
      b.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.creator;
        const wasFollowing = getFollowing().includes(id);
        toggleFollow(id);
        // Update followers map accordingly
        updateFollowersMap(id, !wasFollowing);
      });
    });

    feed.querySelectorAll('[data-design]').forEach(img => {
      img.addEventListener('click', (e) => openDesignModal(e.currentTarget.dataset.design));
    });

    // Bind like buttons in feed
    feed.querySelectorAll('[data-like-post]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const svg = btn.querySelector('svg');
        if (svg.getAttribute('fill') === 'currentColor') {
          svg.setAttribute('fill', 'none');
          btn.style.color = '';
        } else {
          svg.setAttribute('fill', 'currentColor');
          btn.style.color = '#ff4444';
        }
      });
    });

    // Bind add to cart buttons in feed
    feed.querySelectorAll('[data-cart-design]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const designId = e.currentTarget.dataset.cartDesign;
        const designName = e.currentTarget.dataset.designName;
        showSizeSelector(designId, designName, (size) => {
          addDesignToCart(designId, size, designName);
        });
      });
    });
  }

  function renderSuggested() {
    const root = document.getElementById('suggestedCreators');
    if (!root) return;
    const following = getFollowing();
    // Exclude current user from suggested creators
    const suggestedCreators = creators.filter(c => c.id !== currentUserFull.id);
    if (!suggestedCreators.length) {
      console.warn('No suggested creators to render');
      root.innerHTML = '<p>No suggested creators.</p>';
      return;
    }
    root.innerHTML = suggestedCreators.map(c => {
      const isFollowing = following.includes(c.id);
      return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
        <a href="profile.html?user=${encodeURIComponent(c.id)}" style="display:block;flex:0 0 48px;text-decoration:none"><img src="${c.avatar}" style="width:48px;height:48px;border-radius:10px;object-fit:cover" /></a>
        <div style="flex:1">
          <div style="font-weight:700"><a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></div>
        </div>
        <button class="btn btn-follow" data-creator="${c.id}">${isFollowing ? 'Following' : 'Follow'}</button>
      </div>`;
    }).join('');

    // bind
    root.querySelectorAll('.btn-follow').forEach(b => b.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.creator;
      const wasFollowing = getFollowing().includes(id);
      toggleFollow(id);
      updateFollowersMap(id, !wasFollowing);
    }));
  }

  function renderFollowing() {
    const root = document.getElementById('followingList');
    if (!root) return;
    const following = getFollowing();
    if (!following.length) {
      console.warn('No following to render');
      root.textContent = 'You are not following anyone yet.';
      return;
    }
    root.innerHTML = following.map(id => {
      const c = resolveCreator(id);
      return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;justify-content:space-between;width:100%">
        <div style="display:flex;gap:8px;align-items:center;min-width:0;flex:1">
          <a href="profile.html?user=${encodeURIComponent(c.id)}" style="display:block;flex:0 0 44px;text-decoration:none"><img src="${c.avatar}" style="width:44px;height:44px;border-radius:8px;object-fit:cover" /></a>
          <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></div>
        </div>
        <button class="btn btn-secondary" data-unfollow-user="${c.id}" style="padding:4px 10px;font-size:12px;flex-shrink:0;white-space:nowrap">Unfollow</button>
      </div>`;
    }).join('');

    // Bind unfollow buttons
    root.querySelectorAll('[data-unfollow-user]').forEach(btn => {
      btn.addEventListener('click', () => {
        const userId = btn.dataset.unfollowUser;
        toggleFollow(userId);
        // Update followers map
        updateFollowersMap(userId, false);
      });
    });
  }

  // Modal
  function openDesignModal(designId) {
    const design = designs.find(d => d.id === designId);
    const c = resolveCreator(design.creator);
    const modal = document.getElementById('designModal');
    const content = document.getElementById('modalContent');
    content.innerHTML = `
      <div style="flex:1;min-width:260px">
        <img src="${design.img}" alt="${design.title}" style="width:100%;border-radius:12px;object-fit:cover;max-height:600px" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjYwIiBoZWlnaHQ9IjYwMCIgdmlld0JveD0iMCAwIDI2MCA2MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjIwIiB5PSIyMCIgd2lkdGg9IjIyMCIgaGVpZ2h0PSI1NjAiIHJ4PSIyNCIgcnk9IjI0Ij48L3JlY3Q+PGNpcmNsZSBjeD0iMTMwIiBjeT0iMzAwIiBy0iNDAiPjwvY2lyY2xlPjwvc3ZnPg=='" />
      </div>
      <div style="flex:1;min-width:220px">
        <h3 style="margin-top:0">${design.title}</h3>
        <p style="color:#666">by <a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></p>
        <p style="margin-top:10px">A quick preview of the design. In a full implementation this would include metadata, tags, comments and a purchase preview.</p>
        <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" id="modalAddToCart">Add to Cart</button>
          <button class="btn" id="modalOrder">Order this design</button>
          <button class="btn" id="modalFollow">${getFollowing().includes(c.id) ? 'Following' : 'Follow'}</button>
        </div>
      </div>`;
    modal.style.display = 'block';

    document.getElementById('modalAddToCart').addEventListener('click', () => {
      showSizeSelector(design.id, design.title, (size) => {
        addDesignToCart(design.id, size, design.title);
      });
    });

    document.getElementById('modalOrder').addEventListener('click', () => {
      localStorage.setItem('mby_selected_design', design.id);
      localStorage.setItem('mby_selected_size', 'M'); // Default size
      window.location.href = 'shop.html';
    });

    document.getElementById('modalFollow').addEventListener('click', () => {
      const wasFollowing = getFollowing().includes(c.id);
      toggleFollow(c.id);
      // Update followers map to keep follower counts consistent
      updateFollowersMap(c.id, !wasFollowing);
      document.getElementById('modalFollow').textContent = getFollowing().includes(c.id) ? 'Following' : 'Follow';
    });
  }

  document.getElementById('closeModal').addEventListener('click', () => {
    document.getElementById('designModal').style.display = 'none';
  });

  // Initial render
  renderTrending();
  renderTrendingDesigns();
  renderFeed();
  renderSuggested();
  renderFollowing();

  // Attach profile name to header
  const profileLink = document.getElementById('profileLink');
  profileLink.textContent = currentUser.name;
  profileLink.href = `profile.html?user=${encodeURIComponent(currentUserFull.id)}`; // Link to own profile

  // LOGOUT: remove auth key and redirect to login
  // Frontend-only: this clears the localStorage auth key and any session-selected design
  // After removing `mby_user` the page-guard at the top of this file will prevent access
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      // Optional confirmation to avoid accidental logout
      const ok = confirm('Are you sure you want to log out of MadebyU?');
      if (!ok) return;

      // Remove authentication and session keys
      localStorage.removeItem('mby_user');
      // Clear any transient selection related to ordering
      localStorage.removeItem('mby_selected_design');

      // Hide any modals and state to ensure a clean UX
      const modal = document.getElementById('designModal');
      if (modal) modal.style.display = 'none';

      // Redirect to login page. Community page is protected and will redirect
      // automatically if user navigates here without `mby_user`.
      window.location.href = 'login.html';
    });
  }

  // Explanation for backend integration (comment only):
  // - Replace the mock arrays with fetched data from API endpoints:
  //   GET /api/creators, GET /api/designs, GET /api/posts
  // - Use authentication tokens (HTTP-only cookies or Authorization header)
  // - For follow actions: POST /api/follow { creatorId } and DELETE /api/follow/{id}
  // - For likes/orders: POST /api/orders with design id and user info
  // - Persist state server-side and rehydrate UI from API responses

})();
