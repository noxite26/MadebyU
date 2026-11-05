/**
 * Cart Management Module
 * Handles all cart-related operations: retrieval, saving, adding, removing, and updating items
 */

// ============================================================================
// Core Cart Functions
// ============================================================================

function getCart() {
  // Load ONLY from localStorage.getItem('cart')
  const rawCart = localStorage.getItem('cart');
  
  // If null or empty, return empty array
  if (rawCart === null || rawCart === '' || rawCart === '[]') {
    console.log('ℹ️  Cart is empty (localStorage.getItem("cart") is null or empty)');
    return [];
  }
  
  // Parse and validate
  try {
    const cart = JSON.parse(rawCart);
    if (!Array.isArray(cart)) {
      console.error('❌ localStorage cart is not an array:', cart);
      return [];
    }
    return cart;
  } catch (e) {
    console.error('❌ Failed to parse localStorage cart:', e);
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function addToCart(designId, size) {
  const cart = getCart();
  const existing = cart.find(item => item.designId === designId && item.size === size);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ designId, size, quantity: 1 });
  }
  saveCart(cart);
}

function removeFromCart(index) {
  const cart = getCart();
  const item = cart[index];
  
  // If item has a DB id, also remove from MySQL
  if (item && item.dbCartId && typeof CartSync !== 'undefined') {
    CartSync.removeItem(item.dbCartId).catch(err => {
      console.error('[cart.js] removeItem DB error:', err);
    });
  }

  cart.splice(index, 1);
  saveCart(cart);
  renderCart();
  if (typeof CartSync !== 'undefined') CartSync.updateNavCounter();
}

function updateQuantity(index, quantity) {
  const cart = getCart();
  quantity = parseInt(quantity);
  if (quantity <= 0) {
    removeFromCart(index);
  } else {
    const item = cart[index];
    item.quantity = quantity;
    saveCart(cart);
    
    // Sync to MySQL if we have a DB id
    if (item && item.dbCartId && typeof CartSync !== 'undefined') {
      CartSync.updateQty(item.dbCartId, quantity).catch(err => {
        console.error('[cart.js] updateQty DB error:', err);
      });
    }
    
    renderCart();
  }
}

// ============================================================================
// Design Info Retrieval
// ============================================================================

function getDesignInfo(designId) {
  // Check external designs (from community)
  if (designId.startsWith('ext_')) {
    const imageIndex = parseInt(designId.split('_')[1]) - 1;
    const externalImages = [
      '1.jpg', '2.png', '3.png', '4.png', '5.png', '6.png', '7.png', '8.png', '9.jpg',
      '10.png', '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.png',
      '18.jpg', '19.jpg', '20.png', '21.jpg', '22.jpg', '23.png', '24.png', '25.png',
      '26.png', '27.png'
    ];
    return {
      image: `GRT-shirt/${externalImages[imageIndex]}`,
      name: 'Community Design',
      source: 'Community'
    };
  }

  // Check user designs (custom designs)
  const currentUser = JSON.parse(localStorage.getItem('mby_user'));
  if (!currentUser) {
    return { image: '', name: 'Unknown Design', source: 'Custom' };
  }

  const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');

  // Search in all users' designs (in case they added someone else's public design)
  for (const userId in allDesigns) {
    const userDesigns = allDesigns[userId] || [];
    const design = userDesigns.find(d => d.id === designId);
    if (design) {
      return {
        image: design.image,
        name: design.name || 'Custom Design',
        source: 'Custom'
      };
    }
  }

  return { image: '', name: 'Design', source: 'Unknown' };
}

// ============================================================================
// Cart Rendering
// ============================================================================

function renderCart() {
  const cart = getCart();
  const container = document.getElementById('cart-items');
  const summary = document.getElementById('cart-summary');
  const totalEl = document.getElementById('cart-total');

  // Log cart contents immediately after loading from localStorage
  console.log('📦 Cart loaded from localStorage ("cart" key):', {
    itemCount: cart.length,
    storageKey: 'cart',
    cart: cart
  });

  if (cart.length === 0) {
    console.log('ℹ️  Cart is empty, showing empty state');
    container.innerHTML = `
      <div class="empty-cart-state">
        <div class="empty-cart-icon">🛒</div>
        <h3>Your cart is empty</h3>
        <p>Browse the community and add designs to get started!</p>
        <a href="community.html" class="btn btn-primary">Browse Community</a>
      </div>
    `;
    summary.style.display = 'none';
    return;
  }

  let total = 0;

  container.innerHTML = cart.map((item, index) => {
    // ── Normalize price fields (DB returns strings like "699.00") ────────────
    const basePrice = parseFloat(item.basePrice || item.unitPrice || 699);
    const unitPrice = parseFloat(item.unitPrice || item.basePrice || 699);

    if (isNaN(basePrice) || basePrice <= 0) {
      console.error('❌ SKIPPED: invalid price for item:', item);
      return '';
    }

    const itemTotal = unitPrice * (parseInt(item.quantity) || 1);
    total += itemTotal;

    // ── Image: item.image (local) OR item.image_url (from DB sync) ────────────
    const imgSrc = item.image || item.image_url || '';

    // ── Source label ──────────────────────────────────────────────────────────
    const inferredSource = item.source
      || item.source_type
      || (item.design_id ? 'custom' : (item.guest_design_ref && String(item.guest_design_ref).startsWith('ext_') ? 'community' : 'custom'));
    const sourceLabel = inferredSource.charAt(0).toUpperCase() + inferredSource.slice(1);

    const displayName = item.title || item.name || 'Design';

    console.log(`✅ Rendering [${index}] "${displayName}"  size=${item.size}  qty=${item.quantity}  price=₹${unitPrice}  dbId=${item.dbCartId || 'local-only'}`);

    return `
    <div class="cart-item">
      <img src="${imgSrc}" alt="${displayName}"
        onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODBwIiBoZWlnaHQ9IjgwIiB2aWV3Qm94PSIwIDAgODAgODAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjgiIHk9IjgiIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCIgcng9IjgiIHJ5PSI4Ij48L3JlY3Q+PGNpcmNsZSBjeD0iNDAiIGN5PSI0MCIgcj0iMTIiPjwvY2lyY2xlPjwvc3ZnPg=='">
      <div class="cart-item-details">
        <h4 class="cart-item-title">${displayName}</h4>
        <p class="cart-item-meta">Size: ${item.size || 'M'} • Source: ${sourceLabel}${item.dbCartId ? '' : ' <em style="color:#f59e0b;font-size:11px;">(saving…)</em>'}</p>
        <div class="cart-item-controls">
          <input type="number" value="${item.quantity || 1}" min="1" max="99"
            class="quantity-input" onchange="updateQuantity(${index}, this.value)">
          <button onclick="removeFromCart(${index})" class="btn-remove">Remove</button>
        </div>
      </div>
      <div class="cart-item-price">
        <div class="price-amount">${formatPrice(itemTotal)}</div>
        <div class="price-unit">@ ${formatPrice(unitPrice)}</div>
      </div>
    </div>
  `;
  }).join('');

  totalEl.innerHTML = `<div class="cart-total-label">Total</div><div class="cart-total-amount">${formatPrice(total)}</div>`;
  summary.style.display = 'flex';
}

// ============================================================================
// Checkout Handler
// ============================================================================

function initializeCheckout() {
  const checkoutBtn = document.getElementById('checkout-btn');
  if (!checkoutBtn) return;

  checkoutBtn.addEventListener('click', async () => {
    console.log('[Cart] Checkout button clicked');

    const cart = getCart();
    if (cart.length === 0) {
      alert('Your cart is empty!');
      return;
    }

    // Disable button during processing
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = 'Placing order…';

    try {
      if (typeof CartSync !== 'undefined') {
        // CartSync.checkout() → POST /api/orders → clears cart → redirects
        await CartSync.checkout();
      } else {
        // Fallback: just redirect to orders page (no DB save)
        console.warn('[Cart] CartSync not loaded — redirecting without DB order creation');
        window.location.href = 'orders.html';
      }
    } catch (err) {
      console.error('[Cart] Checkout error:', err);
      alert('Checkout failed. Please try again.');
    } finally {
      checkoutBtn.disabled = false;
      checkoutBtn.textContent = 'Proceed to Checkout';
    }
  });
}

// ============================================================================
// Page Initialization
// ============================================================================

// Initialize cart when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    renderCart();
    initializeCheckout();
  });
} else {
  // Already loaded
  renderCart();
  initializeCheckout();
}
