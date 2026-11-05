// community.js — Community marketplace backed by community_posts database table
// Responsibilities:
// - Load real community posts from /api/community/posts
// - Display user-generated public designs in the marketplace
// - Handle shopping and cart operations
// - Render featured design from the community feed

console.log("✅ community.js loaded successfully - loading from database");

// API constants
const API_BASE = "http://localhost:5001/api";

(function () {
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

  // Price calculation (shared logic with Design page)
  // DEPRECATED: Use calculateUnitPrice from pricing-utils.js instead
  // Kept for backward compatibility but delegates to shared utility
  function calculatePrice(size) {
    const basePrice = 699; // Default base price
    return calculateUnitPrice(basePrice, size);
  }

  // Cart utilities (shared with other pages)
  function getCart() {
    return JSON.parse(localStorage.getItem("cart") || "[]");
  }

  function saveCart(cart) {
    localStorage.setItem("cart", JSON.stringify(cart));
  }

  function extractCommunityDatabaseDesignId(designRef) {
    if (
      typeof designRef === "number" &&
      Number.isInteger(designRef) &&
      designRef > 0
    ) {
      return designRef;
    }

    if (typeof designRef !== "string") return null;

    if (/^\d+$/.test(designRef)) {
      const parsedNumeric = parseInt(designRef, 10);
      return Number.isInteger(parsedNumeric) && parsedNumeric > 0
        ? parsedNumeric
        : null;
    }

    if (!designRef.startsWith("ext_")) return null;

    const parsed = parseInt(designRef.slice(4), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  function addDesignToCart(cartItemData) {
    // Handle both new object format and legacy parameter format for backward compatibility
    let designId,
      designDbId,
      designTitle,
      designImage,
      basePrice,
      selectedSize,
      selectedQuantity,
      unitPrice;

    if (
      typeof cartItemData === "object" &&
      cartItemData !== null &&
      !Array.isArray(cartItemData)
    ) {
      // New object format: { designId, designDbId?, designTitle, designImage, basePrice, selectedSize, selectedQuantity, unitPrice }
      ({
        designId,
        designDbId,
        designTitle,
        designImage,
        basePrice,
        selectedSize,
        selectedQuantity,
        unitPrice,
      } = cartItemData);
    } else {
      // Legacy format for backward compatibility - parameters: (designId, designTitle, designImage, selectedSize, selectedQuantity, finalComputedPrice)
      console.warn(
        "⚠️ DEPRECATED: addDesignToCart called with old parameter format. Consider updating to object format with basePrice.",
      );
      designId = arguments[0];
      designTitle = arguments[1];
      designImage = arguments[2];
      selectedSize = arguments[3];
      selectedQuantity = arguments[4];
      unitPrice = arguments[5];
      // For legacy calls, derive basePrice from unitPrice by subtracting size modifier
      const sizeAddons = { S: 0, M: 0, L: 0, XL: 100, XXL: 200, XXXL: 300 };
      basePrice = unitPrice - (sizeAddons[selectedSize] || 0);
      console.log("📦 Legacy call converted:", {
        designId,
        basePrice,
        selectedSize,
        unitPrice,
        derivedBasePrice: basePrice,
      });
    }

    const resolvedDesignId =
      designDbId || extractCommunityDatabaseDesignId(designId);
    if (!resolvedDesignId) {
      console.error(
        "❌ ABORT: community design is missing database design_id",
        { designId, designDbId, designTitle },
      );
      alert(
        "Error: This community design is missing its database ID and cannot be added to cart.",
      );
      return false;
    }

    // STRICT CONTRACT: basePrice MUST be present
    if (basePrice === undefined || basePrice === null) {
      console.error("❌ ABORT: basePrice is missing from cart item data", {
        designId,
        designTitle,
        basePrice,
        unitPrice,
        selectedSize,
      });
      alert("Error: Unable to add to cart. Base price is missing.");
      return false;
    }

    if (typeof basePrice !== "number" || basePrice <= 0) {
      console.error("❌ ABORT: basePrice is invalid", {
        received: basePrice,
        type: typeof basePrice,
      });
      alert("Error: Unable to add to cart. Invalid base price.");
      return false;
    }

    // STRICT CONTRACT: unitPrice MUST be present and valid
    if (unitPrice === undefined || unitPrice === null) {
      console.error("❌ ABORT: unitPrice is missing from cart item data", {
        designId,
        designTitle,
        basePrice,
        unitPrice,
        selectedSize,
      });
      alert("Error: Unable to add to cart. Price is missing.");
      return false;
    }

    if (typeof unitPrice !== "number" || isNaN(unitPrice)) {
      console.error("❌ ABORT: unitPrice is not a valid number:", {
        received: unitPrice,
        type: typeof unitPrice,
      });
      alert("Error: Unable to add to cart. Invalid price.");
      return false;
    }

    if (unitPrice <= 0) {
      console.error("❌ ABORT: unitPrice is not positive:", unitPrice);
      alert("Error: Unable to add to cart. Invalid price.");
      return false;
    }

    // Calculate and validate sizeModifier
    const sizeModifier = unitPrice - basePrice;
    if (sizeModifier < 0 || sizeModifier > 300) {
      console.warn("⚠️ WARNING: Unusual size modifier detected", {
        basePrice,
        unitPrice,
        sizeModifier,
      });
    }

    // ── FIX (Bug 1): Delegate entirely to CartSync — do NOT write to localStorage directly.
    //
    // Previously this function wrote to localStorage via saveCart() BEFORE calling
    // CartSync.addItem(). That caused CartSync to see the item as "existing" and
    // increment its quantity, while also inserting a fresh row into MySQL, producing
    // a duplicate entry. CartSync.addItem() already handles localStorage + DB
    // atomically with proper _tempId duplicate prevention — let it own the data.
    if (typeof CartSync === "undefined") {
      console.error("❌ [Cart] CartSync not loaded — cannot add item");
      alert("Cart system unavailable. Please refresh the page and try again.");
      return false;
    }

    console.log("📦 addDesignToCart → delegating to CartSync.addItem()", {
      designId,
      designTitle,
      basePrice,
      selectedSize,
      unitPrice,
      selectedQuantity,
      sizeModifier,
      priceCalculation: `${basePrice} + ${sizeModifier} = ${unitPrice}`,
    });

    // Return the promise so callers can await it and handle success/failure
    return CartSync.addItem({
      design_id: resolvedDesignId,
      guest_design_ref: String(designId), // e.g. "ext_3"
      source_type: "community",
      title: designTitle || "Community Design",
      image_url: designImage || "",
      size: selectedSize,
      quantity: selectedQuantity,
      unit_price: unitPrice,
    })
      .then((result) => {
        if (result && result.success) {
          console.log("✅ [Cart] Community item saved to cart");
          return result;
        } else {
          console.warn("⚠️ [Cart] Cart save failed:", result && result.error);
          return result;
        }
      })
      .catch((err) => {
        console.warn("⚠️ [Cart] Network error while saving cart:", err);
        return { success: false, error: err.message || "Network error" };
      });
  }

  // Helpers

  // Logout function
  window.logout = function () {
    localStorage.removeItem("mby_user");
    localStorage.removeItem("mby_following");
    localStorage.setItem("cart", "[]");
    window.location.href = "login.html";
  };

  // Check authentication
  const currentUser = JSON.parse(localStorage.getItem("mby_user"));
  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  // --- localStorage helpers for users ---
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

  // Migration: Assign deterministic ids to users without them. Idempotent.
  function migrateUsers() {
    const users = loadUsers();
    let changed = false;
    users.forEach((u) => {
      if (!u.id) {
        u.id =
          "u_" +
          btoa(u.email || u.name)
            .replace(/=+$/, "")
            .slice(0, 8);
        changed = true;
      }
    });
    if (changed) saveUsers(users);
  }
  migrateUsers(); // Run once per load

  // Ensure current user has an id and is in mby_users
  function ensureCurrentUserInUsers() {
    const users = loadUsers();
    let existing = users.find((u) => u.email === currentUser.email);
    if (!existing) {
      existing = {
        id: "u_" + btoa(currentUser.email).replace(/=+$/, "").slice(0, 8),
        name: currentUser.name,
        email: currentUser.email,
        avatar: `https://i.pravatar.cc/80?u=${encodeURIComponent(currentUser.email)}`,
      };
      users.push(existing);
      saveUsers(users);
    }
    return existing;
  }
  const currentUserFull = ensureCurrentUserInUsers();

  // Set sidebar profile info
  const sidebarAvatar = document.getElementById("sidebarAvatar");
  const sidebarName = document.getElementById("sidebarName");
  if (sidebarAvatar && sidebarName) {
    sidebarAvatar.src =
      currentUserFull.avatar ||
      `https://i.pravatar.cc/80?u=${encodeURIComponent(currentUser.email)}`;
    sidebarName.textContent = currentUser.name;
  }

  // Get creators from mby_users (all users are creators for now)
  function getCreators() {
    const users = loadUsers();
    // Always ensure we have some default creators besides the current user
    const defaults = [
      {
        id: "c_alex",
        name: "alex.studio",
        email: "alex@example.com",
        avatar: "https://i.pravatar.cc/80?img=12",
      },
      {
        id: "c_tess",
        name: "tess.creates",
        email: "tess@example.com",
        avatar: "https://i.pravatar.cc/80?img=18",
      },
      {
        id: "c_mai",
        name: "maidesigns",
        email: "mai@example.com",
        avatar: "https://i.pravatar.cc/80?img=24",
      },
      {
        id: "c_jo",
        name: "jo_draws",
        email: "jo@example.com",
        avatar: "https://i.pravatar.cc/80?img=32",
      },
    ];

    // Add defaults if they don't exist
    let changed = false;
    defaults.forEach((def) => {
      if (!users.find((u) => u.id === def.id)) {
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
      "1.jpg",
      "2.png",
      "3.png",
      "4.png",
      "5.png",
      "6.png",
      "7.png",
      "8.png",
      "9.jpg",
      "10.png",
      "11.jpg",
      "12.jpg",
      "13.jpg",
      "14.jpg",
      "15.jpg",
      "16.jpg",
      "17.png",
      "18.jpg",
      "19.jpg",
      "20.png",
      "21.jpg",
      "22.jpg",
      "23.png",
      "24.png",
      "25.png",
      "26.png",
      "27.png",
    ];

    // Get creators excluding current user
    const otherCreators = creators.filter((c) => c.id !== currentUserFull.id);

    // If no other creators, don't create designs (shouldn't happen with defaults)
    if (otherCreators.length === 0) return [];

    // Distribute designs evenly across three price tiers
    const designs = [];
    const totalDesigns = externalImages.length;
    const tierSize = Math.ceil(totalDesigns / 3);

    externalImages.forEach((img, i) => {
      const creatorIndex = i % otherCreators.length;
      const creator = otherCreators[creatorIndex];

      // Assign tier number (1, 2, or 3) based on position in thirds
      // First third: priceTier = 1, basePrice = 699
      // Second third: priceTier = 2, basePrice = 899
      // Final third: priceTier = 3, basePrice = 1299
      let priceTier, basePrice;
      if (i < tierSize) {
        priceTier = 1;
        basePrice = 699;
      } else if (i < tierSize * 2) {
        priceTier = 2;
        basePrice = 899;
      } else {
        priceTier = 3;
        basePrice = 1299;
      }

      // Generate stable metadata for sorting (once per design, not per filter)
      const ratingScore = Math.floor(Math.random() * 5) + 1; // 1-5 stars
      const trendScore = Math.floor(Math.random() * 100); // 0-99 trend points

      designs.push({
        id: `ext_${i + 1}`,
        design_id: i + 1,
        title: generateDesignName(),
        img: `GRT-shirt/${img}`,
        creator: creator.id,
        basePrice: basePrice,
        priceTier: priceTier,
        ratingScore: ratingScore,
        trendScore: trendScore,
      });

      // Console log for debugging
      console.log(
        `📍 Design created: "${designs[designs.length - 1].title}", index: ${i}, tier: ${priceTier}, basePrice: ${basePrice}, rating: ${ratingScore}, trend: ${trendScore}`,
      );
    });
    return designs;
  }

  const externalDesigns = getExternalDesigns();

  // Use all external designs for filtering and display
  // renderDesignFeed() will filter by tier and slice to 8
  // renderTrendingDesigns() will filter by creator and slice to 6
  let designs = externalDesigns;
  let communityPosts = []; // Will be loaded from API

  // ==========================================
  // Load community posts from database
  // ==========================================
  async function loadCommunityPosts() {
    console.log("[Community] Loading posts from database...");
    try {
      const res = await fetch(API_BASE + "/community/posts");
      if (!res.ok) {
        console.warn("[Community] Failed to load posts:", res.status);
        return [];
      }
      const posts = await res.json();
      console.log(
        `[Community] ✅ Loaded ${posts.length} community posts from database`,
      );

      // Convert database posts to designs format for display
      const postsAsDesigns = posts.map((post, idx) => ({
        id: `community_${post.design_id}`,
        design_id: post.design_id,
        title: post.content || "Untitled Design",
        img: post.image_url || "",
        creator: post.creator_id || post.user_id,
        creatorName: post.username || "Unknown Creator",
        creatorAvatar:
          post.profile_image || `https://i.pravatar.cc/150?u=${post.username}`,
        basePrice: post.price || 699,
        post_id: post.id,
        created_at: post.created_at,
        priceTier: 1, // Community posts are all standard price
        ratingScore: Math.floor(Math.random() * 5) + 1,
        trendScore: Math.floor(Math.random() * 100),
      }));

      communityPosts = posts;
      return postsAsDesigns;
    } catch (err) {
      console.error("[Community] Error loading posts:", err);
      return [];
    }
  }

  const posts = designs.slice(0, 4).map((d, i) => ({
    id: `p${i + 1}`,
    userId: d.creator,
    designId: d.id,
    text: [
      "Just dropped a new design — loving the colors!",
      "Experimenting with new styles and patterns.",
      "Retro vibes for summer merch.",
      "Minimal lines, huge impact.",
    ][i],
  }));

  // Persisted states
  const followingKey = "mby_following";
  const likesKey = "mby_likes";

  function getFollowing() {
    return JSON.parse(localStorage.getItem(followingKey) || "[]");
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

  // Card shopping handler - add event listeners for size/quantity/cart on trending cards
  function attachCardShoppingHandlers(cardElement, designId, designName) {
    const sizeSelect = cardElement.querySelector(".card-size-select");
    const priceDisplay = cardElement.querySelector(".card-price-display");
    const qtyInput = cardElement.querySelector(".card-qty-input");
    const addBtn = cardElement.querySelector(".card-add-to-cart-btn");

    if (!sizeSelect || !priceDisplay || !qtyInput || !addBtn) return;

    // Update price when size changes
    sizeSelect.addEventListener("change", () => {
      const price = calculatePrice(sizeSelect.value);
      priceDisplay.textContent = formatPrice(price);
    });

    // Add to cart button
    addBtn.addEventListener("click", (e) => {
      e.stopPropagation(); // Prevent opening product modal
      const size = sizeSelect.value;
      const quantity = parseInt(qtyInput.value) || 1;

      if (quantity < 1) {
        alert("Quantity must be at least 1");
        return;
      }

      const designImage = btn.dataset.designImage || "";
      // Read exact displayed price from card
      const displayedPrice =
        parseInt(priceDisplay?.dataset.price) || calculatePrice(size);
      addDesignToCart(
        designId,
        designName,
        designImage,
        size,
        quantity,
        displayedPrice,
      );

      // Reset quantity
      qtyInput.value = 1;
    });
  }

  function showSizeSelector(designId, designName, callback) {
    const modal = document.getElementById("sizeModal");
    modal.style.display = "block";

    const sizeButtons = modal.querySelectorAll(".size-option-btn");

    // Remove previous listeners
    sizeButtons.forEach((btn) => {
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
    });

    // Add new listeners
    modal.querySelectorAll(".size-option-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const size = btn.dataset.size;
        modal.style.display = "none";
        callback(size);
      });
    });
  }

  // Close size modal
  const closeSizeModalBtn = document.getElementById("closeSizeModal");
  const sizeModalEl = document.getElementById("sizeModal");
  if (closeSizeModalBtn && sizeModalEl) {
    closeSizeModalBtn.addEventListener("click", () => {
      sizeModalEl.style.display = "none";
    });
  }

  // Maintain a followers map for simple follower counts and profile pages.
  // Structure: { [creatorId]: [email1, email2, ...] }
  function getFollowersMap() {
    try {
      return JSON.parse(localStorage.getItem("mby_followers") || "{}");
    } catch (e) {
      return {};
    }
  }
  function setFollowersMap(m) {
    localStorage.setItem("mby_followers", JSON.stringify(m));
  }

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
    return (
      creators.find((c) => c.id === id) || { id: id, name: id, avatar: "" }
    );
  }

  // Navigate to a creator's profile page. Centralized helper to keep navigation
  // logic in one place and ensure URL encoding.
  function goToProfile(creatorId) {
    window.location.href = `creator-profile.html?user=${encodeURIComponent(creatorId)}`;
  }

  // Render featured creators strip with avatars and tooltips
  function renderCreatorAvatars() {
    const container = document.getElementById("creatorsAvatars");
    if (!container) return;

    // Get top 8 creators (excluding current user) for the featured strip
    const featuredCreators = creators
      .filter((c) => c.id !== currentUserFull.id)
      .slice(0, 8);

    if (!featuredCreators.length) {
      container.innerHTML =
        '<p style="color: #999; font-size: 12px;">No creators available</p>';
      return;
    }

    container.innerHTML = featuredCreators
      .map(
        (creator) => `
      <div class="creator-avatar-item" onclick="goToProfile('${creator.id}')" title="${creator.name}">
        <img src="${creator.avatar || "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMmM4ZTkxIiBzdHJva2Utd2lkdGg9IjIiPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcng9IjgiPjwvcmVjdD48Y2lyY2xlIGN4PSIyNCIgY3k9IjEyIiByPSI0Ij48L2NpcmNsZT48cGF0aCBkPSJNIDQgMzAgYSAyMCAxNiAwIDAgMSA0MCAwIj48L3BhdGg+PC9zdmc+"}" alt="${creator.name}" style="width: 100%; height: 100%; object-fit: cover;">
        <div class="creator-avatar-tooltip">${creator.name}</div>
      </div>
    `,
      )
      .join("");
  }

  function renderTrending() {
    // Note: renderTrending() is now obsolete - sidebar no longer exists
    // The trendingList element is no longer used in the desktop-first layout
    return;
    // Exclude designs created by current user
    const trendingDesigns = designs
      .filter((d) => d.creator !== currentUserFull.id)
      .slice(0, 3);
    const container = document.getElementById("trendingList");
    if (!container) return;
    if (!trendingDesigns.length) {
      console.warn("No trending designs to render");
      container.innerHTML = "<p>No trending designs yet.</p>";
      return;
    }
    container.innerHTML = trendingDesigns
      .map((d) => {
        const c = resolveCreator(d.creator);
        return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
        <img src="${d.img}" alt="${d.title}" style="width:56px;height:72px;object-fit:cover;border-radius:8px" onerror="console.warn('Failed to load image: ${d.img}'); this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTYiIGhlaWdodD0iNzIiIHZpZXdCb3g9IjAgMCA1NiA3MiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZGRkIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjY0IiByeD0iOCIgcnk9IjgiPjwvcmVjdD48Y2lyY2xlIGN4PSIyOCIgY3k9IjM2IiBy0iMTIiPjwvY2lyY2xlPjwvc3ZnPg==';" />
        <div>
          <div style="font-weight:600">${d.title}</div>
          <div style="font-size:13px;color:#666">by <a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></div>
        </div>
      </div>`;
      })
      .join("");
  }

  function renderTrendingDesigns() {
    // Exclude designs created by current user and only show public
    const allDesigns = JSON.parse(localStorage.getItem("mby_designs") || "{}");
    const publicDesigns = [];
    for (const userId in allDesigns) {
      if (userId !== currentUserFull.id) {
        publicDesigns.push(
          ...allDesigns[userId].filter((d) => d.visibility === "public"),
        );
      }
    }
    const trendingDesigns = [
      ...publicDesigns,
      ...designs.filter((d) => d.creator !== currentUserFull.id),
    ].slice(0, 6);
    const row = document.getElementById("trendingDesigns");
    if (!row) return;
    if (!trendingDesigns.length) {
      console.warn("No trending designs to render");
      row.innerHTML = "<p>No trending designs available.</p>";
      return;
    }
    row.innerHTML = trendingDesigns
      .map((d, idx) => {
        const c = resolveCreator(
          d.creator || d.id.split("_")[0].replace("u_", ""),
        );
        const likes = Math.floor(Math.random() * 500) + 100;
        const remixes = Math.floor(Math.random() * 150) + 20;
        const defaultSize = "M";
        const defaultPrice = calculatePrice(defaultSize);

        return `<div class="trend-card" data-id="${d.id}">
        <div class="trend-card-badge">#${idx + 1}</div>
        <div class="trend-card-image">
          <img src="${d.image || d.img}" alt="${d.title || d.name}" class="trend-card-image-img" onerror="console.warn('Failed to load image: ${d.image || d.img}'); this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjgwIiBoZWlnaHQ9IjMyMCIgdmlld0JveD0iMCAwIDI4MCAzMjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSIyMCIgeT0iMjAiIHdpZHRoPSIyNDAiIGhlaWdodD0iMjgwIiByeD0iMjAiLz48Y2lyY2xlIGN4PSIxNDAiIGN5PSIxNjAiIHI9IjQwIi8+PC9zdmc+';\" />
        </div>
        <div class="trend-card-content">
          <h3 class="trend-card-title">${d.title || d.name}</h3>
          <div class="trend-card-creator">
            <img src="${c.avatar}" alt="${c.name}" class="trend-card-creator-avatar" />
            <div class="trend-card-creator-info">
              <div class="trend-card-creator-name">${c.name}</div>
              <div class="trend-card-social-stats">
                <span class="social-stat"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" opacity="0.7"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>${likes}</span>
                <span class="social-stat"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7"><path d="M9 18h6M9 14h6M9 10h6M5 21h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z"></path></svg>${remixes}</span>
              </div>
            </div>
          </div>
          <div class="trend-card-shopping">
            <div class="shopping-controls">
              <div class="size-control"><label>Size</label><select class="size-select" data-design-id="${d.id}"><option value="XS">XS</option><option value="S">S</option><option value="M" selected>M</option><option value="L">L</option><option value="XL">XL</option><option value="XXL">XXL</option></select></div>
              <div class="quantity-control"><label>Qty</label><input type="number" class="qty-input" value="1" min="1" max="99" data-design-id="${d.id}" /></div>
            </div>
            <div class="price-display" data-design-id="${d.id}" data-price="${defaultPrice}">${formatPrice(defaultPrice)}</div>
            <button class="btn-add-trending" data-design-id="${d.id}" data-design-name="${d.title || d.name}" style="width:100%;margin-top:12px;">Add to Cart</button>
          </div>
        </div>
      </div>`;
      })
      .join("");

    // Bind size change events
    row.querySelectorAll(".size-select").forEach((select) => {
      select.addEventListener("change", (e) => {
        const designId = e.target.dataset.designId;
        const size = e.target.value;
        const price = calculatePrice(size);
        const priceDisplay = row.querySelector(
          `[data-design-id="${designId}"][data-price]`,
        );
        if (priceDisplay) {
          priceDisplay.dataset.price = price;
          priceDisplay.textContent = formatPrice(price);
        }
      });
    });

    // Bind add to cart buttons
    row.querySelectorAll(".btn-add-trending").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const designId = e.target.dataset.designId;
        const designName = e.target.dataset.designName;
        const sizeSelect = row.querySelector(
          `[data-design-id="${designId}"].size-select`,
        );
        const qtyInput = row.querySelector(
          `[data-design-id="${designId}"].qty-input`,
        );
        const priceDisplay = row.querySelector(
          `[data-design-id="${designId}"][data-price]`,
        );
        const size = sizeSelect ? sizeSelect.value : "M";
        const quantity = qtyInput ? parseInt(qtyInput.value, 10) : 1;
        if (quantity < 1 || quantity > 99) {
          alert("Quantity must be between 1 and 99");
          return;
        }
        const designImage =
          row.querySelector(`[data-design-id="${designId}"]`)?.dataset
            .designImage || "";
        // Read exact displayed price from card
        const displayedPrice = priceDisplay
          ? parseInt(priceDisplay.dataset.price)
          : calculatePrice(size);
        addDesignToCart(
          designId,
          designName,
          designImage,
          size,
          quantity,
          displayedPrice,
        );
        if (qtyInput) qtyInput.value = 1;
      });
    });
  }

  function renderFeed() {
    // Note: renderFeed() is now obsolete - main feed removed from desktop-first layout
    return;
    const feed = document.getElementById("feed");
    if (!feed) return;
    if (!posts.length) {
      console.warn("No posts to render");
      feed.innerHTML =
        "<p>No posts yet. Follow some creators to see their designs!</p>";
      return;
    }
    const following = getFollowing();

    // Show all posts but highlight followed creators
    feed.innerHTML = posts
      .map((post, idx) => {
        const creator = resolveCreator(post.userId);
        const design = designs.find((d) => d.id === post.designId) || {};
        const isFollowing = following.includes(creator.id);

        // Generate timestamps (relative to current time, going backwards)
        const hoursAgo = (posts.length - idx) * 3;
        const postDate = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
        const timeStr =
          hoursAgo < 24
            ? `${hoursAgo}h ago`
            : `${Math.floor(hoursAgo / 24)}d ago`;

        // Remix count indicator (mock data)
        const remixCount = Math.floor(Math.random() * 25) + 5;
        const isRemix = Math.random() > 0.6;

        return `<div class="timeline-item">
        <div class="timeline-dot"></div>
        <article class="feed-card">
          <div class="feed-card-header">
            <div class="feed-card-creator">
              <a href="profile.html?user=${encodeURIComponent(creator.id)}" class="feed-card-creator-link">
                <img src="${creator.avatar}" alt="${creator.name}" class="feed-card-creator-avatar" />
              </a>
              <div class="feed-card-creator-info">
                <a href="profile.html?user=${encodeURIComponent(creator.id)}" class="feed-card-creator-name">
                  ${creator.name}
                </a>
                <div class="feed-card-timestamp">${timeStr}</div>
              </div>
            </div>
            ${isRemix ? '<div class="feed-card-remix-badge">🔄 Remix</div>' : ""}
          </div>

          <div class="feed-card-image">
            <img src="${design.img}" alt="${design.title}" data-design="${design.id}" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSIyMCIgeT0iMjAiIHdpZHRoPSIzNjAiIGhlaWdodD0iMjYwIiByeD0iMjAiLz48Y2lyY2xlIGN4PSIyMDAiIGN5PSIxNTAiIHI9IjQwIi8+PC9zdmc+'" class="feed-card-image-img" />
          </div>

          <div class="feed-card-content">
            <h3 class="feed-card-title">${design.title}</h3>
            <p class="feed-card-description">${post.text}</p>

            <div class="feed-card-stats">
              <span class="feed-stat">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                </svg>
                Featured
              </span>
              ${
                isRemix
                  ? `<span class="feed-stat remix-stat">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 18h6M9 14h6M9 10h6M5 21h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z"></path>
                </svg>
                ${remixCount} remixes
              </span>`
                  : ""
              }
            <div class="feed-stat price-stat">${formatPrice(calculatePrice("M"))}</div>
            </div>
          </div>

          <div class="feed-card-shopping">
            <div class="shopping-controls">
              <div class="size-control"><label>Size</label><select class="feed-size-select" data-design-id="${design.id}"><option value="XS">XS</option><option value="S">S</option><option value="M" selected>M</option><option value="L">L</option><option value="XL">XL</option><option value="XXL">XXL</option></select></div>
              <div class="quantity-control"><label>Qty</label><input type="number" class="feed-qty-input" value="1" min="1" max="99" data-design-id="${design.id}" /></div>
            </div>

            <div class="feed-card-actions">
              <button class="feed-action-btn btn-follow" data-creator="${creator.id}">
                ${isFollowing ? "✓ Following" : "Follow"}
              </button>
              <button class="feed-action-btn btn-cart feed-add-cart" data-cart-design="${design.id}" data-design-name="${design.title}">
                Add to Cart
              </button>
            </div>
          </div>
        </article>
      </div>`;
      })
      .join("");

    // Bind interactions
    feed.querySelectorAll(".btn-follow").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = e.currentTarget.dataset.creator;
        const wasFollowing = getFollowing().includes(id);
        toggleFollow(id);
        updateFollowersMap(id, !wasFollowing);

        // Update button state
        if (!wasFollowing) {
          e.currentTarget.textContent = "✓ Following";
        } else {
          e.currentTarget.textContent = "Follow";
        }
      });
    });

    feed.querySelectorAll(".feed-card-image-img").forEach((img) => {
      img.addEventListener("click", (e) =>
        openDesignModal(e.currentTarget.dataset.design),
      );
    });

    // Bind like buttons in feed
    feed.querySelectorAll(".btn-like").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const svg = btn.querySelector("svg");
        btn.classList.toggle("liked");
        if (svg.getAttribute("fill") === "currentColor") {
          svg.setAttribute("fill", "none");
          btn.style.color = "";
        } else {
          svg.setAttribute("fill", "currentColor");
          btn.style.color = "#ff4444";
        }
      });
    });

    // Bind add to cart buttons in feed - new shopping controls version
    feed.querySelectorAll(".feed-add-cart").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const designId = e.currentTarget.dataset.cartDesign;
        const designName = e.currentTarget.dataset.designName;
        const sizeSelect = feed.querySelector(
          `[data-design-id="${designId}"].feed-size-select`,
        );
        const qtyInput = feed.querySelector(
          `[data-design-id="${designId}"].feed-qty-input`,
        );
        const priceDisplay = feed.querySelector(
          `[data-design-id="${designId}"][data-price]`,
        );
        const size = sizeSelect ? sizeSelect.value : "M";
        const quantity = qtyInput ? parseInt(qtyInput.value, 10) : 1;
        if (quantity < 1 || quantity > 99) {
          alert("Quantity must be between 1 and 99");
          return;
        }
        const designImage =
          feed.querySelector(`[data-design-id="${designId}"]`)?.dataset.image ||
          "";
        // Read exact displayed price from card
        const displayedPrice = priceDisplay
          ? parseInt(priceDisplay.dataset.price)
          : calculatePrice(size);
        addDesignToCart(
          designId,
          designName,
          designImage,
          size,
          quantity,
          displayedPrice,
        );
        if (qtyInput) qtyInput.value = 1;
      });
    });

    // Bind size change events for feed cards
    feed.querySelectorAll(".feed-size-select").forEach((select) => {
      select.addEventListener("change", (e) => {
        e.stopPropagation();
        // Size change just updates the display, no need for dynamic pricing display in feed
      });
    });
  }

  function renderSuggested() {
    const root = document.getElementById("suggestedCreators");
    if (!root) return;
    const following = getFollowing();
    // Exclude current user from suggested creators
    const suggestedCreators = creators.filter(
      (c) => c.id !== currentUserFull.id,
    );
    if (!suggestedCreators.length) {
      console.warn("No suggested creators to render");
      root.innerHTML = "<p>No suggested creators.</p>";
      return;
    }

    root.innerHTML = suggestedCreators
      .map((c) => {
        const isFollowing = following.includes(c.id);

        return `<div class="creator-list-row">
        <a href="/profile/${encodeURIComponent(c.id)}" class="creator-list-avatar-link">
          <img src="${c.avatar}" alt="${c.name}" class="creator-list-avatar" />
        </a>
        <a href="/profile/${encodeURIComponent(c.id)}" class="creator-list-name">${c.name}</a>
        <button class="creator-list-follow-btn btn-follow ${isFollowing ? "following" : ""}" data-creator="${c.id}">
          ${isFollowing ? "✓ Following" : "Follow"}
        </button>
      </div>`;
      })
      .join("");

    // Bind follow buttons (UI only for now)
    root.querySelectorAll(".btn-follow").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.preventDefault();
        // UI-only: toggle button state without backend call
        const btn = e.currentTarget;
        const isFollowing = btn.classList.contains("following");

        if (isFollowing) {
          btn.classList.remove("following");
          btn.textContent = "Follow";
        } else {
          btn.classList.add("following");
          btn.textContent = "✓ Following";
        }
      }),
    );
  }

  function renderFollowing() {
    // Note: renderFollowing() is now obsolete - sidebar no longer exists
    return;
    const root = document.getElementById("followingList");
    if (!root) return;
    const following = getFollowing();
    if (!following.length) {
      console.warn("No following to render");
      root.textContent = "You are not following anyone yet.";
      return;
    }
    root.innerHTML = following
      .map((id) => {
        const c = resolveCreator(id);
        return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;justify-content:space-between;width:100%">
        <div style="display:flex;gap:8px;align-items:center;min-width:0;flex:1">
          <a href="profile.html?user=${encodeURIComponent(c.id)}" style="display:block;flex:0 0 44px;text-decoration:none"><img src="${c.avatar}" style="width:44px;height:44px;border-radius:8px;object-fit:cover" /></a>
          <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><a href="profile.html?user=${encodeURIComponent(c.id)}" style="color:inherit;text-decoration:none;cursor:pointer">${c.name}</a></div>
        </div>
        <button class="btn btn-secondary" data-unfollow-user="${c.id}" style="padding:4px 10px;font-size:12px;flex-shrink:0;white-space:nowrap">Unfollow</button>
      </div>`;
      })
      .join("");

    // Bind unfollow buttons
    root.querySelectorAll("[data-unfollow-user]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const userId = btn.dataset.unfollowUser;
        toggleFollow(userId);
        // Update followers map
        updateFollowersMap(userId, false);
      });
    });
  }

  // Modal
  function openDesignModal(designId) {
    const design = designs.find((d) => d.id === designId);
    const c = resolveCreator(design.creator);
    const modal = document.getElementById("designModal");
    const content = document.getElementById("modalContent");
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
          <button class="btn" id="modalFollow">${getFollowing().includes(c.id) ? "Following" : "Follow"}</button>
        </div>
      </div>`;
    modal.style.display = "block";

    const modalAddToCartBtn = document.getElementById("modalAddToCart");
    if (modalAddToCartBtn) {
      modalAddToCartBtn.addEventListener("click", () => {
        showSizeSelector(design.id, design.title, (size) => {
          // Use calculated price (no displayed price available in modal size selector)
          const unitPrice = calculatePrice(size);
          const designImage = design.image || "";
          addDesignToCart(
            design.id,
            design.title,
            designImage,
            size,
            1,
            unitPrice,
          );
          alert(`Added 1x ${design.title} (${size}) to cart!`);
        });
      });
    }

    const modalOrderBtn = document.getElementById("modalOrder");
    if (modalOrderBtn) {
      modalOrderBtn.addEventListener("click", () => {
        localStorage.setItem("mby_selected_design", design.id);
        localStorage.setItem("mby_selected_size", "M"); // Default size
        window.location.href = "shop.html";
      });
    }

    const modalFollowBtn = document.getElementById("modalFollow");
    if (modalFollowBtn) {
      modalFollowBtn.addEventListener("click", () => {
        const wasFollowing = getFollowing().includes(c.id);
        toggleFollow(c.id);
        // Update followers map to keep follower counts consistent
        updateFollowersMap(c.id, !wasFollowing);
        const modalFollowBtnUpdate = document.getElementById("modalFollow");
        if (modalFollowBtnUpdate)
          modalFollowBtnUpdate.textContent = getFollowing().includes(c.id)
            ? "Following"
            : "Follow";
      });
    }
  }

  // Open product detail modal for marketplace purchase
  function openProductModal(designId) {
    const design = designs.find((d) => d.id === designId);
    if (!design) return;

    const creator = resolveCreator(design.creator);
    const modal = document.getElementById("productModal");
    const content = document.getElementById("productModalContent");

    // Render product detail modal with size, quantity, and add to cart
    content.innerHTML = `
      <div class="product-modal-image">
        <img src="${design.image || design.img}" alt="${design.title || "Design"}" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDQwMCA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzMzMyIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSI1MCIgeT0iNTAiIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIiBjeD0iMjAwIiBjeT0iMjAwIi8+PGNpcmNsZSBjeD0iMjAwIiBjeT0iMjAwIiByPSI2MCIvPjwvc3ZnPg=='" />
      </div>
      <div class="product-modal-details">
        <h2 class="product-title">${design.title || design.name}</h2>
        <p class="product-creator">By <a href="/profile/${encodeURIComponent(creator.id)}" class="creator-profile-link">${creator.name}</a></p>
        
        <div class="product-price">
          <span class="price-label">Price</span>
          <span class="price-value">₹2,499</span>
        </div>

        <div class="product-options">
          <div class="size-selector">
            <label class="option-label">Size</label>
            <div class="size-options">
              <button class="size-btn" data-size="S">S</button>
              <button class="size-btn" data-size="M">M</button>
              <button class="size-btn active" data-size="L">L</button>
              <button class="size-btn" data-size="XL">XL</button>
              <button class="size-btn" data-size="XXL">XXL</button>
            </div>
          </div>

          <div class="quantity-selector">
            <label class="option-label">Quantity</label>
            <div class="quantity-controls">
              <button class="qty-btn qty-minus" id="qtyMinus">−</button>
              <input type="number" id="qtyInput" class="qty-input" value="1" min="1" max="99">
              <button class="qty-btn qty-plus" id="qtyPlus">+</button>
            </div>
          </div>
        </div>

        <div class="product-actions">
          <button id="addToCartBtn" class="btn btn-primary btn-wide">Add to Cart</button>
          <button id="buyNowBtn" class="btn btn-secondary btn-wide">Buy Now</button>
        </div>

        <div class="product-info">
          <p class="info-text">Free shipping on orders over ₹5,000. Estimated delivery: 5-7 business days.</p>
        </div>
      </div>
    `;

    // State for current selection
    let selectedSize = "L";
    let selectedQuantity = 1;

    // Size button handlers
    content.querySelectorAll(".size-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        content
          .querySelectorAll(".size-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedSize = btn.dataset.size;
      });
    });

    // Quantity handlers
    const qtyMinusBtn = content.querySelector("#qtyMinus");
    const qtyInputEl = document.getElementById("qtyInput");
    if (qtyMinusBtn && qtyInputEl) {
      qtyMinusBtn.addEventListener("click", () => {
        if (selectedQuantity > 1) {
          selectedQuantity--;
          qtyInputEl.value = selectedQuantity;
        }
      });
    }

    const qtyPlusBtn = content.querySelector("#qtyPlus");
    if (qtyPlusBtn && qtyInputEl) {
      qtyPlusBtn.addEventListener("click", () => {
        if (selectedQuantity < 99) {
          selectedQuantity++;
          qtyInputEl.value = selectedQuantity;
        }
      });
    }

    if (qtyInputEl) {
      qtyInputEl.addEventListener("change", (e) => {
        const val = parseInt(e.target.value) || 1;
        selectedQuantity = Math.max(1, Math.min(99, val));
        qtyInputEl.value = selectedQuantity;
      });
    }

    // Add to Cart handler
    const addToCartBtnEl = content.querySelector("#addToCartBtn");
    if (addToCartBtnEl) {
      addToCartBtnEl.addEventListener("click", () => {
        const unitPrice = calculatePrice(selectedSize);
        const designImage = design.image || "";
        addDesignToCart(
          designId,
          design.title,
          designImage,
          selectedSize,
          selectedQuantity,
          unitPrice,
        );
        modal.style.display = "none";
      });
    }

    // Buy Now handler
    const buyNowBtnEl = content.querySelector("#buyNowBtn");
    if (buyNowBtnEl) {
      buyNowBtnEl.addEventListener("click", () => {
        const unitPrice = calculatePrice(selectedSize);
        const designImage = design.image || "";
        addDesignToCart(
          designId,
          design.title,
          designImage,
          selectedSize,
          selectedQuantity,
          unitPrice,
        );
        localStorage.setItem("mby_selected_design", designId);
        localStorage.setItem("mby_selected_size", selectedSize);
        localStorage.setItem("mby_selected_quantity", selectedQuantity);
        window.location.href = "shop.html";
      });
    }

    modal.style.display = "flex";
  }

  const closeProductModalBtn = document.getElementById("closeProductModal");
  if (closeProductModalBtn) {
    closeProductModalBtn.addEventListener("click", () => {
      const productModal = document.getElementById("productModal");
      if (productModal) {
        productModal.style.display = "none";
      }
    });
  }

  // Marketplace filter and sort controls
  function setupMarketplaceControls() {
    // Category filter
    const categoryFilter = document.getElementById("categoryFilter");
    if (categoryFilter) {
      categoryFilter.addEventListener("change", (e) => {
        const selected = Array.from(
          categoryFilter.querySelectorAll("input:checked"),
        ).map((input) => input.value);
        console.log("Category filter:", selected);
        // TODO: Implement category filtering logic
      });
    }

    // Size filter
    const sizeFilter = document.getElementById("sizeFilter");
    if (sizeFilter) {
      sizeFilter.addEventListener("change", (e) => {
        const selected = Array.from(
          sizeFilter.querySelectorAll("input:checked"),
        ).map((input) => input.value);
        console.log("Size filter:", selected);
        // TODO: Implement size filtering logic
      });
    }

    // Price range sliders
    const priceMin = document.getElementById("priceMin");
    const priceMax = document.getElementById("priceMax");
    const priceMinDisplay = document.getElementById("priceMinDisplay");
    const priceMaxDisplay = document.getElementById("priceMaxDisplay");

    if (priceMin && priceMax) {
      const updatePriceDisplay = () => {
        priceMinDisplay.textContent = formatPrice(parseInt(priceMin.value));
        priceMaxDisplay.textContent = formatPrice(parseInt(priceMax.value));
        console.log("Price range:", priceMin.value, "-", priceMax.value);
        // TODO: Implement price range filtering logic
      };

      priceMin.addEventListener("change", updatePriceDisplay);
      priceMax.addEventListener("change", updatePriceDisplay);
    }

    // Sort buttons
    const sortBtns = document.querySelectorAll(".sort-btn");
    sortBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        sortBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const sortType = btn.dataset.sort;
        console.log("Sort by:", sortType);
        // TODO: Implement sorting logic
      });
    });
  }

  setupMarketplaceControls();

  // Close modal when clicking backdrop
  const productModalEl = document.getElementById("productModal");
  if (productModalEl) {
    productModalEl.addEventListener("click", (e) => {
      if (e.target.id === "productModal") {
        productModalEl.style.display = "none";
      }
    });
  }

  // Setup hero featured design
  function setupHeroFeatured() {
    const heroImage = document.getElementById("heroFeaturedImage");
    const heroCreatorName = document.getElementById("heroCreatorName");

    // Use first community post if available
    if (communityPosts.length > 0) {
      const featuredPost = communityPosts[0];
      if (heroImage) {
        heroImage.src = featuredPost.image_url || "";
        heroImage.alt = featuredPost.content || "Featured Design";
      }
      if (heroCreatorName) {
        heroCreatorName.textContent =
          featuredPost.username || "Community Creator";
      }
      return;
    }

    // Fallback to localStorage public designs
    const allDesigns = JSON.parse(localStorage.getItem("mby_designs") || "{}");
    let featuredDesign = null;
    let featuredCreator = null;

    for (const userId in allDesigns) {
      const userDesigns = allDesigns[userId].filter(
        (d) => d.visibility === "public",
      );
      if (userDesigns.length > 0) {
        featuredDesign =
          userDesigns[Math.floor(Math.random() * userDesigns.length)];
        featuredCreator = resolveCreator(userId);
        break;
      }
    }

    if (!featuredDesign && designs.length > 0) {
      featuredDesign = designs[Math.floor(Math.random() * designs.length)];
      featuredCreator = resolveCreator(featuredDesign.creator);
    }

    if (featuredDesign && heroImage) {
      heroImage.src = featuredDesign.image || featuredDesign.img || "";
      heroImage.alt = featuredDesign.title || "Featured Design";
    }

    if (featuredCreator && heroCreatorName) {
      heroCreatorName.textContent = featuredCreator.name || "Unknown Creator";
    }
  }

  // Check if current user has created a profile (has designs or profile data)
  function userHasProfile() {
    const allDesigns = JSON.parse(localStorage.getItem("mby_designs") || "{}");
    const userDesigns = allDesigns[currentUserFull.id];
    return userDesigns && userDesigns.length > 0;
  }

  // Determine user role based on authentication and design history
  // Role-aware CTA logic:
  // - 'creator': User is logged in AND has published designs → Show "View My Account"
  // - 'user': User is logged in but no designs yet → Show "Start Creating"
  // (Note: Page-guard at top ensures only authenticated users can access this page)
  function getUserRole() {
    // User is logged in (checked at top of file, so we only get here if authenticated)
    const hasDesigns = userHasProfile();

    if (hasDesigns) {
      return "creator"; // Has published designs
    }
    return "user"; // Logged in but no designs yet
  }

  // Update CTA section based on authentication status and user role
  // - Creator: Links to profile.html to view/manage designs and followers
  // - User: Links to design.html to start creating their first design
  function updateCTASection() {
    const ctaTitle = document.querySelector(".cta-title");
    const ctaText = document.querySelector(".cta-text");
    const ctaLink = document.querySelector(".cta-link");

    if (!ctaTitle || !ctaText || !ctaLink) return;

    const userRole = getUserRole();

    if (userRole === "creator") {
      // User is a creator with published designs
      ctaTitle.textContent = "Your Creative Hub";
      ctaText.textContent =
        "View and manage all your created designs, connect with followers, and grow your creative presence in our community.";
      ctaLink.textContent = "View My Account";
      ctaLink.href = "profile.html";
    } else if (userRole === "user") {
      // User is logged in but hasn't created designs yet
      ctaTitle.textContent = "Ready to Create?";
      ctaText.textContent =
        "Start your creative journey with MadebyU. Design, publish, and share your unique creations with our community.";
      ctaLink.textContent = "Start Creating";
      ctaLink.href = "design.html";
    }
  }

  // MARKETPLACE FILTERS & SORTING
  // Price tier tiers (allowed values only)
  // Map price values to tier numbers
  const PRICE_TIERS = [699, 899, 1299];
  const TIER_NUMBERS = [1, 2, 3];

  // Convert price value to tier number (1, 2, or 3)
  function priceToTierNumber(price) {
    const numPrice = parseInt(price);
    const tierIndex = PRICE_TIERS.reduce((nearest, tier, idx) => {
      return Math.abs(numPrice - tier) <
        Math.abs(numPrice - PRICE_TIERS[nearest])
        ? idx
        : nearest;
    }, 0);
    return TIER_NUMBERS[tierIndex];
  }

  // Snap slider value to nearest price tier
  function snapToNearestTier(value) {
    const numValue = parseInt(value);
    return PRICE_TIERS.reduce((nearest, tier) => {
      return Math.abs(numValue - tier) < Math.abs(numValue - nearest)
        ? tier
        : nearest;
    });
  }

  // State for active filters and sort
  let activeFilters = {
    categories: ["all"],
    sizes: ["all"],
    priceMax: 1299,
    sortBy: "trending",
  };

  // Initialize filter event listeners
  function initializeFilters() {
    // Category filter checkboxes
    const categoryFilter = document.getElementById("categoryFilter");
    if (categoryFilter) {
      categoryFilter
        .querySelectorAll('input[type="checkbox"]')
        .forEach((checkbox) => {
          checkbox.addEventListener("change", (e) => {
            const value = e.target.value;
            const allCheckbox =
              categoryFilter.querySelector('input[value="all"]');
            const otherCheckboxes = Array.from(
              categoryFilter.querySelectorAll(
                'input[type="checkbox"]:not([value="all"])',
              ),
            ).filter((cb) => cb !== e.target);

            if (value === "all") {
              if (e.target.checked) {
                // "All" checked: check all others and update filter
                activeFilters.categories = ["all"];
                otherCheckboxes.forEach((cb) => (cb.checked = true));
              } else {
                // "All" unchecked: keep current selections
                activeFilters.categories = Array.from(
                  categoryFilter.querySelectorAll(
                    'input:checked:not([value="all"])',
                  ),
                ).map((cb) => cb.value);
                if (activeFilters.categories.length === 0) {
                  activeFilters.categories = ["all"];
                  allCheckbox.checked = true;
                }
              }
            } else {
              // Individual category changed
              if (e.target.checked) {
                activeFilters.categories = activeFilters.categories.filter(
                  (c) => c !== "all",
                );
                if (!activeFilters.categories.includes(value)) {
                  activeFilters.categories.push(value);
                }
                // Uncheck "All" since an individual is checked
                allCheckbox.checked = false;
              } else {
                activeFilters.categories = activeFilters.categories.filter(
                  (c) => c !== value,
                );
                // If no categories selected, revert to "All"
                if (activeFilters.categories.length === 0) {
                  activeFilters.categories = ["all"];
                  allCheckbox.checked = true;
                }
              }
            }
            renderDesignFeed();
          });
        });
    }

    // Size filter checkboxes
    const sizeFilter = document.getElementById("sizeFilter");
    if (sizeFilter) {
      sizeFilter
        .querySelectorAll('input[type="checkbox"]')
        .forEach((checkbox) => {
          checkbox.addEventListener("change", (e) => {
            const value = e.target.value;
            const allCheckbox = sizeFilter.querySelector('input[value="all"]');
            const otherCheckboxes = Array.from(
              sizeFilter.querySelectorAll(
                'input[type="checkbox"]:not([value="all"])',
              ),
            ).filter((cb) => cb !== e.target);

            if (value === "all") {
              if (e.target.checked) {
                // "All" checked: check all others and update filter
                activeFilters.sizes = ["all"];
                otherCheckboxes.forEach((cb) => (cb.checked = true));
              } else {
                // "All" unchecked: keep current selections
                activeFilters.sizes = Array.from(
                  sizeFilter.querySelectorAll(
                    'input:checked:not([value="all"])',
                  ),
                ).map((cb) => cb.value);
                if (activeFilters.sizes.length === 0) {
                  activeFilters.sizes = ["all"];
                  allCheckbox.checked = true;
                }
              }
            } else {
              // Individual size changed
              if (e.target.checked) {
                activeFilters.sizes = activeFilters.sizes.filter(
                  (s) => s !== "all",
                );
                if (!activeFilters.sizes.includes(value)) {
                  activeFilters.sizes.push(value);
                }
                // Uncheck "All" since an individual is checked
                allCheckbox.checked = false;
              } else {
                activeFilters.sizes = activeFilters.sizes.filter(
                  (s) => s !== value,
                );
                // If no sizes selected, revert to "All"
                if (activeFilters.sizes.length === 0) {
                  activeFilters.sizes = ["all"];
                  allCheckbox.checked = true;
                }
              }
            }
            renderDesignFeed();
          });
        });
    }

    // Price range slider (single max price with discrete snapping tiers)
    const priceMax = document.getElementById("priceMax");
    const priceMaxDisplay = document.getElementById("priceMaxDisplay");

    if (priceMax) {
      const updatePriceDisplay = () => {
        // Snap the slider value to the nearest tier
        const snappedPrice = snapToNearestTier(priceMax.value);
        const tierNumber = priceToTierNumber(snappedPrice);

        // Update slider to show snapped value
        priceMax.value = snappedPrice;

        // Update active filter with snapped price
        activeFilters.priceMax = snappedPrice;

        // Update display to show only snapped tier value
        if (priceMaxDisplay) {
          priceMaxDisplay.textContent =
            "₹" + snappedPrice.toLocaleString("en-IN");
          console.log(
            `📊 Price tier snapped to: tier ${tierNumber} (₹${snappedPrice})`,
          );
        }

        // Trigger re-render with filtered designs
        renderDesignFeed();
      };

      // Snap on input (while dragging) AND on change (when released)
      priceMax.addEventListener("input", updatePriceDisplay);
      priceMax.addEventListener("change", updatePriceDisplay);
    }

    // Sort buttons
    document.querySelectorAll(".sort-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        // Remove active class from all
        document
          .querySelectorAll(".sort-btn")
          .forEach((b) => b.classList.remove("active"));

        // Add active to clicked
        e.currentTarget.classList.add("active");

        // Update sort filter
        activeFilters.sortBy = e.currentTarget.dataset.sort;
        renderDesignFeed();
      });
    });
  }

  // Normalize design objects with default metadata
  function normalizeDesign(design) {
    // GUARD: Enforce priceTier and basePrice contract
    if (design.priceTier === undefined || design.basePrice === undefined) {
      console.error("❌ GUARD: Design missing pricing contract fields:", {
        designId: design.id,
        title: design.title,
        hasPriceTier: design.priceTier !== undefined,
        hasBasePrice: design.basePrice !== undefined,
        design,
      });
      return null;
    }

    if (
      typeof design.priceTier !== "number" ||
      ![1, 2, 3].includes(design.priceTier)
    ) {
      console.error("❌ GUARD: Design has invalid priceTier:", {
        designId: design.id,
        priceTier: design.priceTier,
        validTiers: [1, 2, 3],
      });
      return null;
    }

    if (
      typeof design.basePrice !== "number" ||
      ![699, 899, 1299].includes(design.basePrice)
    ) {
      console.error("❌ GUARD: Design has invalid basePrice:", {
        designId: design.id,
        basePrice: design.basePrice,
        validPrices: [699, 899, 1299],
      });
      return null;
    }

    return {
      ...design,
      category: design.category || "streetwear",
      sizes: design.sizes || ["XS", "S", "M", "L", "XL", "XXL"],
    };
  }

  // Apply filters and sorting to designs
  function applyFiltersAndSort(designsArray) {
    let filtered = designsArray
      .map(normalizeDesign)
      .filter((d) => d !== null)
      .slice();

    // Apply category filter (skip if 'all' is selected)
    if (!activeFilters.categories.includes("all")) {
      filtered = filtered.filter((d) =>
        activeFilters.categories.includes(d.category),
      );
    }

    // Apply size filter (skip if 'all' is selected)
    if (!activeFilters.sizes.includes("all")) {
      filtered = filtered.filter((d) => {
        // Check if design has any of the selected sizes
        return activeFilters.sizes.some((size) => d.sizes.includes(size));
      });
    }

    // Apply price filter using tier numbers
    const beforePriceFilter = filtered.length;
    const selectedTierNumber = priceToTierNumber(activeFilters.priceMax);

    filtered = filtered.filter((d) => {
      // Filter by tier number: design.priceTier <= selectedTier (cumulative tiers)
      // Slider at ₹699 (tier 1) shows tier 1 only
      // Slider at ₹899 (tier 2) shows tiers 1 + 2
      // Slider at ₹1299 (tier 3) shows tiers 1 + 2 + 3
      const designTier = d.priceTier;
      if (designTier === undefined) {
        console.error(
          "❌ FILTER ERROR: Design missing priceTier during filtering:",
          d,
        );
        return false;
      }
      return designTier <= selectedTierNumber;
    });

    // Log filtered results with tier information
    if (beforePriceFilter > 0) {
      const visibleDesignInfo = filtered
        .map((d) => `${d.title} (tier ${d.priceTier})`)
        .join(", ");
      console.log(`🎯 Price filter applied:`, {
        selectedTier: selectedTierNumber,
        selectedPrice: `₹${activeFilters.priceMax}`,
        designsBefore: beforePriceFilter,
        designsAfter: filtered.length,
        visibleDesigns: visibleDesignInfo || "none",
      });
    }

    // Warn if price filter eliminates all designs
    if (beforePriceFilter > 0 && filtered.length === 0) {
      console.warn(
        `⚠️ Price filter (tier ${selectedTierNumber}, max: ₹${activeFilters.priceMax}) eliminated all ${beforePriceFilter} designs. Consider adjusting filter range.`,
      );
    }

    // Apply sorting
    switch (activeFilters.sortBy) {
      case "newest":
        filtered = filtered.reverse();
        break;
      case "toprated":
        // Sort by stored ratingScore (stable, generated once per design)
        filtered = filtered.sort((a, b) => {
          return (b.ratingScore || 0) - (a.ratingScore || 0);
        });
        break;
      case "trending":
        // Sort by stored trendScore (stable, generated once per design)
        filtered = filtered.sort((a, b) => {
          return (b.trendScore || 0) - (a.trendScore || 0);
        });
        break;
      default:
        break;
    }

    return filtered;
  }

  // Shuffle array utility
  function shuffleArray(arr) {
    const shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Render designs for marketplace center feed (2-column grid)
  function renderDesignFeed() {
    const container = document.getElementById("designFeed");
    if (!container) {
      console.error("❌ designFeed container not found");
      return;
    }

    // Add fade-out effect
    container.style.opacity = "0.5";
    container.style.transition = "opacity 0.3s ease";

    // Simulate network delay with setTimeout
    setTimeout(() => {
      // Apply all active filters and sorting to designs
      const filtered = applyFiltersAndSort(designs);

      console.log(
        `📊 Filters applied: ${filtered.length} designs match criteria`,
        {
          categories: activeFilters.categories,
          sizes: activeFilters.sizes,
          priceMax: `₹${activeFilters.priceMax}`,
          sortBy: activeFilters.sortBy,
          matchedDesigns: filtered
            .map((d) => `${d.title} (tier ${d.priceTier})`)
            .join(", "),
        },
      );

      // Take first 8 for feed display (deterministic, no shuffling)
      const feedDesigns = filtered.slice(0, 8);

      console.log(
        `🎯 Rendering ${feedDesigns.length} designs in feed (deterministic slice of filtered results)`,
        feedDesigns,
      );

      if (feedDesigns.length === 0) {
        console.error("❌ No designs match current filters");
        container.innerHTML =
          "<p>No designs match your filters. Try adjusting the price slider or filters.</p>";
        container.style.opacity = "1";
        return;
      }

      // Update feed title and count
      const feedTitle = document.getElementById("feedTitle");
      const designCount = document.getElementById("designCount");
      if (feedTitle) feedTitle.textContent = "All Designs";
      if (designCount)
        designCount.textContent = `Showing ${feedDesigns.length} designs`;

      // Render cards with error handling
      const cardHTML = feedDesigns
        .map((d, idx) => {
          try {
            // Ensure design has required fields with defaults
            const designTitle = (d.title || "Untitled Design").toString();
            const designImage = (d.image || d.img || "").toString();
            const creatorId = (d.creator || "system").toString();

            // Get creator with fallback
            let c = resolveCreator(creatorId);
            if (!c || !c.name) {
              c = { name: "Community Creator", id: "system" };
            }

            const likes = Math.floor(Math.random() * 500) + 100;
            const remixes = Math.floor(Math.random() * 150) + 20;
            const creatorInitial = (c.name.charAt(0) || "C").toUpperCase();
            const designId = d.id || `design_${idx}`;
            const likeStorageKey = `like_${designId}`;
            const isLiked = localStorage.getItem(likeStorageKey) === "true";
            const storedLikes = parseInt(
              localStorage.getItem(`likes_count_${designId}`) || likes,
            );

            return `
          <div class="design-card" data-design-id="${designId}" data-design-db-id="${d.design_id || ""}" data-base-price="${d.basePrice}" data-image="${designImage}" data-source="Community">
            <img src="${designImage}" alt="${designTitle}" class="design-card-image" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjM2MCIgdmlld0JveD0iMCAwIDQwMCAzNjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2VlZSIgc3Ryb2tlLXdpZHRoPSIyIj48cmVjdCB4PSIyMCIgeT0iMjAiIHdpZHRoPSIzNjAiIGhlaWdodD0iMzIwIiByeD0iMjAiLz48Y2lyY2xlIGN4PSIyMDAiIGN5PSIxODAiIHI9IjYwIi8+PC9zdmc+'" />
            
            <div class="design-card-content">
              <div class="design-card-header">
                <h3 class="design-card-title">${designTitle}</h3>
                <span class="design-card-badge">New</span>
              </div>

              <div class="design-card-creator">
                <div class="design-card-creator-avatar">${creatorInitial}</div>
                <a href="#" onclick="goToProfile('${c.id}'); return false;" style="color: #2c8e91; text-decoration: none;">
                  ${c.name}
                </a>
              </div>

              <div class="design-card-social">
                <div class="social-item likes-item" data-design-id="${designId}" data-design-initial-likes="${likes}">
                  <svg class="like-icon ${isLiked ? "active" : ""}" viewBox="0 0 24 24" width="16" height="16" fill="${isLiked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                  </svg>
                  <span class="like-count">${storedLikes}</span> likes
                </div>
                <div class="social-item">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M9 12l2 2 4-4M12 6v6"/>
                  </svg>
                  ${remixes} remixes
                </div>
              </div>

              <div class="design-card-shopping">
                <div class="marketplace-shopping-controls">
                  <select class="marketplace-size-select" data-design-id="${designId}">
                    <option value="XS">XS</option>
                    <option value="S">S</option>
                    <option value="M" selected>M</option>
                    <option value="L">L</option>
                    <option value="XL">XL</option>
                    <option value="XXL">XXL</option>
                  </select>
                  <input type="number" class="marketplace-qty-input" value="1" min="1" max="99" data-design-id="${designId}" />
                </div>

                <div class="marketplace-price" data-design-id="${designId}">${formatPrice(calculateUnitPrice(d.basePrice, "M"))}</div>
                <button class="marketplace-add-btn" data-design-id="${d.id || `design_${idx}`}" data-design-name="${designTitle}">Add to Cart</button>
              </div>
            </div>
          </div>
        `;
          } catch (error) {
            console.error(`❌ Error rendering design ${idx}:`, error, d);
            // Log basePrice for debugging
            console.log(`📌 Design: "${d.title}", basePrice: ${d.basePrice}`);
            // Continue rendering other cards, skip this one
            return "";
          }
        })
        .join("");

      container.innerHTML = cardHTML;
      console.log("✅ Design cards rendered successfully");

      // Fade-in effect
      container.style.opacity = "1";

      // Attach shopping event listeners to each card
      container.querySelectorAll(".design-card").forEach((card) => {
        const designId = card.dataset.designId;
        const designDbId = extractCommunityDatabaseDesignId(
          card.dataset.designDbId || "",
        );
        const designName = card.querySelector(".design-card-title").textContent;
        const basePrice = parseInt(card.dataset.basePrice) || 699;
        const designImage = card.dataset.image || "";
        const source = card.dataset.source || "Community";
        const sizeSelect = card.querySelector(".marketplace-size-select");
        const qtyInput = card.querySelector(".marketplace-qty-input");
        const priceDisplay = card.querySelector(".marketplace-price");
        const addBtn = card.querySelector(".marketplace-add-btn");
        const likesItem = card.querySelector(".likes-item");

        // Size change listener: update displayed price based on selected size
        if (sizeSelect && priceDisplay) {
          sizeSelect.addEventListener("change", (e) => {
            const selectedSize = e.target.value;
            const unitPrice = calculateUnitPrice(basePrice, selectedSize); // Compute final price using basePrice + size modifier
            priceDisplay.textContent = formatPrice(unitPrice);
            priceDisplay.dataset.unitPrice = unitPrice; // Store for Add to Cart to use
            console.log(
              `📌 ${designName} - basePrice: ${basePrice}, size: ${selectedSize}, unitPrice: ${unitPrice}`,
            );
          });

          // Set initial unitPrice data attribute using default size M
          const initialSize = sizeSelect.value || "M";
          const initialUnitPrice = calculateUnitPrice(basePrice, initialSize);
          priceDisplay.dataset.unitPrice = initialUnitPrice;
          console.log(
            `📌 Initial: ${designName} - basePrice: ${basePrice}, defaultSize: ${initialSize}, unitPrice: ${initialUnitPrice}`,
          );
        }

        // Like interaction — wired to LikeSync for MySQL persistence
        if (likesItem) {
          const postRef = String(designId); // Use designId as the post_ref (e.g. "ext_3")
          const likeIcon = likesItem.querySelector(".like-icon");
          const likeCountSpan = likesItem.querySelector(".like-count");

          // Restore cached like state
          if (typeof LikeSync !== "undefined") {
            const cached = LikeSync.isLiked(postRef);
            const cachedCount = LikeSync.getCachedCount(postRef);
            if (likeIcon) likeIcon.classList.toggle("active", cached);
            if (likeCountSpan && cachedCount > 0)
              likeCountSpan.textContent = cachedCount;
          }

          likesItem.addEventListener("click", async (e) => {
            e.preventDefault();

            if (typeof LikeSync !== "undefined") {
              // Optimistic: toggle icon immediately
              const wasLiked = likeIcon
                ? likeIcon.classList.contains("active")
                : false;
              if (likeIcon) {
                likeIcon.classList.toggle("active", !wasLiked);
                likeIcon.style.animation = "none";
                if (!wasLiked)
                  setTimeout(() => {
                    likeIcon.style.animation =
                      "popHeart 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)";
                  }, 10);
              }

              // Call API
              const result = await LikeSync.toggle(postRef);
              if (result) {
                if (likeCountSpan) likeCountSpan.textContent = result.count;
                if (likeIcon) likeIcon.classList.toggle("active", result.liked);
                console.log(
                  `[LikeSync] ${result.liked ? "❤️ Liked" : "🤍 Unliked"} ${postRef}  count=${result.count}`,
                );
              }
            } else {
              // Fallback: localStorage-only like
              console.warn(
                "[Community] likeSync.js not loaded — likes not persisted to DB",
              );
              const likeStorageKey = `like_${designId}`;
              const likesCountKey = `likes_count_${designId}`;
              const isCurrentlyLiked =
                localStorage.getItem(likeStorageKey) === "true";
              let currentCount = parseInt(
                likeCountSpan ? likeCountSpan.textContent : 0,
              );
              if (isCurrentlyLiked) {
                localStorage.removeItem(likeStorageKey);
                localStorage.setItem(likesCountKey, currentCount - 1);
                if (likeIcon) likeIcon.classList.remove("active");
                currentCount--;
              } else {
                localStorage.setItem(likeStorageKey, "true");
                localStorage.setItem(likesCountKey, currentCount + 1);
                if (likeIcon) likeIcon.classList.add("active");
                currentCount++;
              }
              if (likeCountSpan) likeCountSpan.textContent = currentCount;
            }
          });

          likesItem.style.cursor = "pointer";
        }

        // Add to cart button
        if (addBtn) {
          addBtn.addEventListener("click", async (e) => {
            e.preventDefault();
            const size = sizeSelect?.value || "M";
            const quantity = parseInt(qtyInput?.value) || 1;

            // Read exact displayed price (unitPrice set by size change listener)
            const displayedPrice = priceDisplay?.dataset.unitPrice
              ? parseInt(priceDisplay.dataset.unitPrice)
              : calculatePrice(size);

            if (displayedPrice <= 0 || isNaN(displayedPrice)) {
              console.error("❌ Invalid price for cart add:", displayedPrice);
              alert("Error: Invalid price. Please try again.");
              return;
            }

            if (quantity < 1 || quantity > 99) {
              alert("Quantity must be between 1 and 99");
              return;
            }

            console.log("📦 Adding to cart with pricing contract:", {
              designId,
              designName,
              basePrice: basePrice,
              size,
              unitPrice: displayedPrice,
              quantity,
              sizeModifier: displayedPrice - basePrice,
              priceCalculation: `${basePrice} + ${displayedPrice - basePrice} = ${displayedPrice}`,
            });

            // Disable button during add to prevent double-clicks
            const originalText = addBtn.textContent;
            addBtn.disabled = true;
            addBtn.textContent = "Adding...";

            try {
              const result = await addDesignToCart({
                designId: designId,
                designDbId: designDbId,
                designTitle: designName,
                designImage: designImage,
                basePrice: basePrice,
                selectedSize: size,
                selectedQuantity: quantity,
                unitPrice: displayedPrice,
              });

              if (result && result.success) {
                alert(`✅ Added ${quantity}x ${designName} (${size}) to cart!`);
                if (qtyInput) qtyInput.value = 1;
              } else {
                const errorMsg = result?.error || "Unknown error occurred";
                console.error("❌ Add to cart failed:", errorMsg);
                alert(
                  `❌ Failed to add to cart: ${errorMsg}\n\nPlease check the browser console for details.`,
                );
              }
            } catch (err) {
              console.error("❌ Exception during add to cart:", err);
              alert(`❌ Error: ${err.message || "Failed to add to cart"}`);
            } finally {
              // Re-enable button
              addBtn.disabled = false;
              addBtn.textContent = originalText;
            }
          });
        }
      });
    }, 300); // Simulate network delay
  }

  // Render featured creators in right sidebar
  function renderFeaturedCreators() {
    const container = document.getElementById("featuredCreators");
    if (!container) return;

    const featuredCreators = creators
      .filter((c) => c.id !== currentUserFull.id)
      .slice(0, 5);

    if (!featuredCreators.length) {
      container.innerHTML =
        '<p style="color: #999; font-size: 12px;">No creators available</p>';
      return;
    }

    container.innerHTML = featuredCreators
      .map((creator) => {
        const isFollowing = getFollowing().includes(creator.id);
        const followersMap = getFollowersMap();
        const followerCount = (followersMap[creator.id] || []).length;
        const creatorInitial = creator.name.charAt(0).toUpperCase();

        return `
        <div class="creator-item">
          <div class="creator-item-avatar">${creatorInitial}</div>
          <div class="creator-item-info">
            <h4 class="creator-item-name">${creator.name}</h4>
            <div class="creator-item-stats">${followerCount} followers</div>
          </div>
          <button class="creator-item-follow" data-creator-id="${creator.id}">
            ${isFollowing ? "✓ Following" : "Follow"}
          </button>
        </div>
      `;
      })
      .join("");

    // Attach follow button listeners
    container.querySelectorAll(".creator-item-follow").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const creatorId = btn.dataset.creatorId;
        toggleFollow(creatorId);
        renderFeaturedCreators();
      });
    });
  }

  // Render trending creators in right sidebar
  function renderTrendingCreators() {
    const container = document.getElementById("trendingCreators");
    if (!container) return;

    const trendingCreators = creators
      .filter((c) => c.id !== currentUserFull.id)
      .slice(5, 10);

    if (!trendingCreators.length) {
      container.innerHTML =
        '<p style="color: #999; font-size: 12px;">No trending creators</p>';
      return;
    }

    container.innerHTML = trendingCreators
      .map((creator) => {
        const creatorInitial = creator.name.charAt(0).toUpperCase();

        return `
        <div class="trending-creator-item">
          <div class="trending-creator-info">
            <div class="trending-creator-avatar">${creatorInitial}</div>
            <span class="trending-creator-name">${creator.name}</span>
          </div>
          <div class="trending-badge">🔥 Trending</div>
        </div>
      `;
      })
      .join("");
  }

  // Initialize page rendering safely after DOM is ready
  async function initializePage() {
    console.log("🎨 Initializing Community page...");

    // Check if main containers exist
    const designFeed = document.getElementById("designFeed");
    const featuredCreators = document.getElementById("featuredCreators");
    const trendingCreators = document.getElementById("trendingCreators");

    if (!designFeed) {
      console.error("❌ Design feed container not found");
      return;
    }

    console.log("✅ DOM containers found - loading community posts...");

    // Load community posts from database
    const communityDesigns = await loadCommunityPosts();

    // Merge community posts with external designs
    // Community posts take precedence (shown first)
    designs = [...communityDesigns, ...externalDesigns];
    console.log(
      `✅ Merged ${communityDesigns.length} community posts with ${externalDesigns.length} external designs`,
    );

    console.log("✅ Rendering content");

    setupHeroFeatured();
    updateCTASection();
    renderCreatorAvatars();

    renderTrending();
    renderTrendingDesigns();
    renderFeed();
    renderSuggested();
    renderFollowing();

    // Initialize marketplace filters and sorting
    initializeFilters();

    // Marketplace layout renders
    console.log("📊 Rendering design feed...");
    renderDesignFeed();

    if (featuredCreators) {
      console.log("👥 Rendering featured creators...");
      renderFeaturedCreators();
    }

    if (trendingCreators) {
      console.log("🔥 Rendering trending creators...");
      renderTrendingCreators();
    }

    console.log("✅ Community page fully initialized");
  }

  // Wait for DOM to be ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializePage);
  } else {
    // DOM already loaded
    initializePage();
  }

  // LOGOUT: remove auth key and redirect to login
  // Frontend-only: this clears the localStorage auth key and any session-selected design
  // After removing `mby_user` the page-guard at the top of this file will prevent access
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      // Optional confirmation to avoid accidental logout
      const ok = confirm("Are you sure you want to log out of MadebyU?");
      if (!ok) return;

      // Remove authentication and session keys
      localStorage.removeItem("mby_user");
      // Clear any transient selection related to ordering
      localStorage.removeItem("mby_selected_design");

      // Hide any modals and state to ensure a clean UX
      const modal = document.getElementById("designModal");
      if (modal) modal.style.display = "none";

      // Redirect to login page. Community page is protected and will redirect
      // automatically if user navigates here without `mby_user`.
      window.location.href = "login.html";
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
