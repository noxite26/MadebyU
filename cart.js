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
  cart.splice(index, 1);
  saveCart(cart);
  renderCart();
}

function updateQuantity(index, quantity) {
  const cart = getCart();
  quantity = parseInt(quantity);
  if (quantity <= 0) {
    removeFromCart(index);
  } else {
    // RULE: Only modify quantity - NEVER touch the price
    cart[index].quantity = quantity;
    saveCart(cart);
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
  const skippedItems = [];
  
  container.innerHTML = cart.map((item, index) => {
    // STRICT CONTRACT: basePrice MUST be present
    if (item.basePrice === undefined) {
      console.error('❌ SKIPPED: Item missing basePrice field:', item);
      skippedItems.push({ index, reason: 'missing basePrice', item });
      return '';
    }
    
    if (typeof item.basePrice !== 'number' || item.basePrice <= 0) {
      console.error('❌ SKIPPED: basePrice is invalid:', { item, basePriceType: typeof item.basePrice });
      skippedItems.push({ index, reason: `basePrice type is ${typeof item.basePrice}`, item });
      return '';
    }
    
    // Defensive check: If unitPrice missing, calculate it once using basePrice + size modifier
    let unitPrice = item.unitPrice;
    if (unitPrice === undefined) {
      console.warn('⚠️  DEFENSIVE: unitPrice missing, calculating from basePrice + size modifier', {
        designId: item.designId,
        basePrice: item.basePrice,
        size: item.size
      });
      
      // Calculate unitPrice defensively
      if (typeof calculateUnitPrice === 'function') {
        unitPrice = calculateUnitPrice(item.basePrice, item.size || 'M');
        console.log('✅ Calculated unitPrice using calculateUnitPrice():', { basePrice: item.basePrice, size: item.size, unitPrice });
      } else {
        // Fallback if pricing-utils.js not loaded
        const sizeModifierMap = { 'XL': 100, 'XXL': 200, 'XXXL': 300 };
        const modifier = sizeModifierMap[item.size] || 0;
        unitPrice = item.basePrice + modifier;
        console.log('✅ Calculated unitPrice using fallback logic:', { basePrice: item.basePrice, size: item.size, modifier, unitPrice });
      }
      
      // Save corrected item back to cart
      item.unitPrice = unitPrice;
      saveCart(cart);
    }
    
    if (typeof unitPrice !== 'number') {
      console.error('❌ SKIPPED: unitPrice is not a number:', { item, unitPriceType: typeof unitPrice });
      skippedItems.push({ index, reason: `unitPrice type is ${typeof unitPrice}`, item });
      return '';
    }
    
    // Trust unitPrice (calculated at add-to-cart time or defensively calculated above)
    const basePrice = item.basePrice;
    const sizeModifier = unitPrice - basePrice;
    const displayName = item.title;
    const size = item.size;
    const quantity = item.quantity;
    const itemTotal = unitPrice * quantity;  // DO NOT recalculate - trust unitPrice
    
    total += itemTotal;
    
    console.log('✅ Rendering cart item (pricing contract enforced):', {
      index,
      displayName,
      size,
      basePrice,
      sizeModifier,
      unitPrice,
      pricingFormula: `${basePrice} + ${sizeModifier} = ${unitPrice}`,
      quantity,
      itemTotal,
      itemCalculation: `${unitPrice} × ${quantity} = ${itemTotal}`
    });
    
    return `
    <div class="cart-item">
      <img src="${item.image || ''}" alt="${displayName}" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODBwIiBoZWlnaHQ9IjgwIiB2aWV3Qm94PSIwIDAgODAgODAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2RkZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjgiIHk9IjgiIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCIgcng9IjgiIHJ5PSI4Ij48L3JlY3Q+PGNpcmNsZSBjeD0iNDAiIGN5PSI0MCIgcj0iMTIiPjwvY2lyY2xlPjwvc3ZnPg=='">
      <div class="cart-item-details">
        <h4 class="cart-item-title">${displayName}</h4>
        <p class="cart-item-meta">Size: ${item.size} • Source: ${item.source || 'Community'}</p>
        <div class="cart-item-controls">
          <input type="number" value="${item.quantity}" min="1" max="99" class="quantity-input" onchange="updateQuantity(${index}, this.value)">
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

  console.log('✅ Cart rendered with strict pricing contract enforced:', {
    itemCount: cart.length,
    skippedItemsCount: skippedItems.length,
    skippedItems: skippedItems.length > 0 ? skippedItems : 'none',
    total,
    totalFormatted: formatPrice(total)
  });

  totalEl.innerHTML = `<div class="cart-total-label">Total</div><div class="cart-total-amount">${formatPrice(total)}</div>`;
  summary.style.display = 'flex';
}

// ============================================================================
// Checkout Handler
// ============================================================================

function initializeCheckout() {
  const checkoutBtn = document.getElementById('checkout-btn');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      // For simplicity, assume single item checkout, set first item
      const cart = getCart();
      if (cart.length > 0) {
        const item = cart[0];
        localStorage.setItem('mby_selected_design', item.designId);
        localStorage.setItem('mby_selected_size', item.size);
        window.location.href = 'shop.html';
      }
    });
  }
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
