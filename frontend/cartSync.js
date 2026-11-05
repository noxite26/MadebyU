/**
 * cartSync.js — Centralized cart library for MadebyU
 *
 * Bridges localStorage <-> MySQL.
 * Load on EVERY page that has cart functionality.
 *
 * PUBLIC API:
 *   CartSync.addItem(opts)       — add any item (community or custom design)
 *   CartSync.removeItem(dbId)    — remove by DB cart row id
 *   CartSync.updateQty(dbId, q)  — update quantity
 *   CartSync.checkout()          — POST /api/orders -> redirect to orders.html
 *   CartSync.syncFromDB()        — pull DB cart, MERGE with localStorage
 *   CartSync.pushLocalToDb()     — push unsynced localStorage items to MySQL
 *   CartSync.getLocalCart()      — read localStorage 'cart' array
 *   CartSync.updateNavCounter()  — update badge count in navbar
 */

const CartSync = (() => {
  const API = 'http://localhost:5001/api';

  // ── Auth ──────────────────────────────────────────────────────────────────────
  function getToken() { return localStorage.getItem('token') || null; }

  function authHeaders(extra = {}) {
    const token = getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }

  // ── Fetch wrapper ─────────────────────────────────────────────────────────────
  async function apiFetch(path, options = {}) {
    const url = `${API}${path}`;
    console.log(`[CartSync] -> ${options.method || 'GET'} ${url}`);
    try {
      const res = await fetch(url, { ...options, headers: authHeaders(options.headers) });
      const ct = res.headers.get('content-type') || '';
      const body = ct.includes('application/json')
        ? await res.json()
        : { message: await res.text() };
      console.log(`[CartSync] <- HTTP ${res.status}`, res.ok ? 'OK' : 'ERR', body.message || '');
      return { ok: res.ok, status: res.status, body };
    } catch (err) {
      console.error(`[CartSync] Network error on ${url}:`, err.message);
      console.error('   Backend down? Check: http://localhost:5001/api/health');
      return { ok: false, status: 0, body: { message: err.message }, networkError: true };
    }
  }

  // ── localStorage helpers ──────────────────────────────────────────────────────
  function getLocalCart() {
    try {
      const raw = localStorage.getItem('cart');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      localStorage.setItem('cart', '[]');
      return [];
    }
  }

  function setLocalCart(items) {
    localStorage.setItem('cart', JSON.stringify(items));
    updateNavCounter();
  }

  function isCommunityRef(ref) {
    return typeof ref === 'string' && ref.trim().startsWith('ext_');
  }

  function inferItemSource(item = {}) {
    if (item.source_type === 'community' || item.source === 'community') return 'community';
    if (isCommunityRef(item.guest_design_ref || item.id || item.designId)) return 'community';
    if (item.source_type === 'custom' || item.source === 'custom') return 'custom';
    if (item.design_id) return 'custom';
    return 'custom';
  }

  // ── _tempId lifecycle helpers ─────────────────────────────────────────────────
  // Optimistic items get a _tempId so we can remove them precisely before
  // syncFromDB runs, avoiding the "DB copy + local copy = 2 items" bug.

  function _removeByTempId(tempId) {
    const cart = getLocalCart();
    const before = cart.length;
    const filtered = cart.filter(i => i._tempId !== tempId);
    setLocalCart(filtered);
    console.log(`[CartSync] _removeByTempId(${tempId}): removed ${before - filtered.length} item(s)`);
  }

  function _promoteToUnsynced(tempId) {
    // Remove _tempId so syncFromDB merge includes it as a genuine offline item
    const cart = getLocalCart();
    const item = cart.find(i => i._tempId === tempId);
    if (item) {
      delete item._tempId;
      setLocalCart(cart);
      console.log(`[CartSync] _promoteToUnsynced(${tempId}): kept as offline/unsynced item`);
    }
  }

  // ── Nav counter badge ─────────────────────────────────────────────────────────
  function updateNavCounter() {
    const cart = getLocalCart();
    const totalQty = cart.reduce((s, i) => s + (parseInt(i.quantity) || 1), 0);
    let badge = document.getElementById('cart-nav-badge');
    if (!badge) {
      const link = document.querySelector('a[href="cart.html"]');
      if (link) {
        badge = document.createElement('span');
        badge.id = 'cart-nav-badge';
        badge.style.cssText = [
          'display:inline-flex', 'align-items:center', 'justify-content:center',
          'background:#2c8e91', 'color:#fff', 'border-radius:50%',
          'font-size:11px', 'font-weight:700', 'min-width:18px', 'height:18px',
          'padding:0 4px', 'margin-left:4px', 'line-height:1',
        ].join(';');
        (link.querySelector('.nav-link-content') || link).appendChild(badge);
      }
    }
    if (badge) {
      badge.textContent = totalQty > 0 ? String(totalQty) : '';
      badge.style.display = totalQty > 0 ? 'inline-flex' : 'none';
    }
  }

  // ── Map a DB row to local item shape ──────────────────────────────────────────
  function dbRowToLocalItem(row) {
    const source = inferItemSource(row);
    return {
      dbCartId:         row.id,
      designId:         row.design_id ? String(row.design_id) : (row.guest_design_ref || 'unknown'),
      id:               row.design_id ? String(row.design_id) : (row.guest_design_ref || 'unknown'),
      guest_design_ref: row.guest_design_ref || null,
      design_id:        row.design_id || null,
      source_type:      row.source_type || source,
      title:            row.title || 'Design',
      image:            row.image_url || '',
      size:             row.size || 'M',
      quantity:         parseInt(row.quantity) || 1,
      basePrice:        parseFloat(row.unit_price) || 699,
      unitPrice:        parseFloat(row.unit_price) || 699,
      source,
    };
  }

  // ── syncFromDB — MERGE strategy ───────────────────────────────────────────────
  //
  // FIX: Only merge items that have NO _tempId.
  //
  // Items with _tempId are "in-flight" optimistic items managed by addItem().
  // They are cleaned up by _removeByTempId() before this function is called.
  // If we included them here, we would get:
  //   DB item (dbCartId=5) + local item (_tempId, dbCartId=null) = 2 copies  (BUG)
  // By excluding _tempId items, only the DB version survives.           (FIX)
  //
  async function syncFromDB() {
    if (!getToken()) {
      console.info('[CartSync] syncFromDB: no token — keeping localStorage only');
      updateNavCounter();
      return;
    }

    console.log('[CartSync] syncFromDB() — fetching MySQL cart...');
    const { ok, body, networkError } = await apiFetch('/cart', { method: 'GET' });

    if (networkError || !ok) {
      console.error('[CartSync] syncFromDB: cannot reach server — keeping localStorage as-is');
      updateNavCounter();
      return;
    }

    const dbRows = Array.isArray(body) ? body : [];
    console.log(`[CartSync] syncFromDB: ${dbRows.length} row(s) from MySQL`);

    const localCart = getLocalCart();
    // Keep items that have no dbCartId AND no _tempId (genuine offline items)
    const unsyncedItems = localCart.filter(item => !item.dbCartId && !item._tempId);
    if (unsyncedItems.length > 0) {
      console.log(`[CartSync] syncFromDB: keeping ${unsyncedItems.length} genuinely unsynced item(s)`);
    }

    const dbItems = dbRows.map(dbRowToLocalItem);
    const merged = [...dbItems, ...unsyncedItems];

    setLocalCart(merged);
    console.log(`[CartSync] syncFromDB: merged cart has ${merged.length} item(s)`);
  }

  // ── pushLocalToDb — push genuinely unsynced items to MySQL ────────────────────
  async function pushLocalToDb() {
    if (!getToken()) return;

    const localCart = getLocalCart();
    // Only push items with no dbCartId and no _tempId
    const unsyncedItems = localCart.filter(item => !item.dbCartId && !item._tempId);
    if (unsyncedItems.length === 0) {
      console.log('[CartSync] pushLocalToDb: nothing to push');
      return;
    }

    console.log(`[CartSync] pushLocalToDb: pushing ${unsyncedItems.length} item(s)...`);
    for (const item of unsyncedItems) {
      const source = inferItemSource(item);
      if (source === 'custom' && !item.design_id) {
        console.error('[CartSync] pushLocalToDb: custom item is missing design_id', item.title || item.id);
        continue;
      }

      const dbBody = {
        design_id:        item.design_id || null,
        guest_design_ref: item.guest_design_ref || null,
        source_type:      source,
        title:            item.title || 'Design',
        image_url:        item.image || null,
        size:             item.size || 'M',
        quantity:         parseInt(item.quantity) || 1,
        unit_price:       parseFloat(item.unitPrice || item.basePrice) || 699,
      };
      console.log('[CartSync] pushLocalToDb: pushing', { ref: dbBody.guest_design_ref || dbBody.design_id });
      const result = await apiFetch('/cart', { method: 'POST', body: JSON.stringify(dbBody) });
      if (!result.ok && !result.networkError) {
        console.error('[CartSync] pushLocalToDb: failed for', item.title, '-', result.body.message);
      }
    }
    await syncFromDB();
  }

  // ── addItem ───────────────────────────────────────────────────────────────────
  // opts = { design_id?, guest_design_ref?, title, image_url?, size, quantity, unit_price }
  //
  // DUPLICATE PREVENTION:
  //   When adding a NEW item (not incrementing):
  //   1. Push item with _tempId marker (optimistic UI)
  //   2. POST to MySQL
  //   3a. On SUCCESS: _removeByTempId (kills the local copy), then syncFromDB
  //       (adds back the DB copy with real dbCartId). ONE copy in localStorage.
  //   3b. On networkError: _promoteToUnsynced (keeps item, removes _tempId marker)
  //   3c. On server error: _removeByTempId (removes ghost item)
  //
  async function addItem(opts = {}) {
    const {
      design_id        = null,
      guest_design_ref = null,
      source_type      = null,
      title            = 'Design',
      image_url        = '',
      size             = 'M',
      quantity         = 1,
      unit_price       = 699,
    } = opts;

    console.log('[CartSync] addItem()', {
      design_id, guest_design_ref, source_type, title, size, quantity, unit_price,
      image_url_len: image_url ? image_url.length : 0,
    });

    if (!design_id && !guest_design_ref) {
      console.error('[CartSync] addItem: need design_id or guest_design_ref');
      return { success: false, error: 'Missing design identifier' };
    }

    const incomingSource =
      source_type === 'community' || source_type === 'custom'
        ? source_type
        : (isCommunityRef(guest_design_ref) ? 'community' : 'custom');
    const matchFn = item => {
      if (design_id) {
        return (
          (item.designId === String(design_id) || item.design_id === design_id) &&
          item.size === size
        );
      }

      if (incomingSource === 'community' && guest_design_ref) {
        return (
          (item.guest_design_ref === guest_design_ref || item.id === guest_design_ref || item.designId === guest_design_ref) &&
          item.size === size
        );
      }

      return false;
    };


    const localCart = getLocalCart();
    const existing  = localCart.find(matchFn);

    if (existing) {
      // ── EXISTING item: just increment. No duplicate risk, no _tempId needed. ─
      existing.quantity = parseInt(existing.quantity) + parseInt(quantity);
      console.log('[CartSync] addItem: incremented existing item to qty', existing.quantity);
      setLocalCart(localCart);

      if (getToken()) {
        const dbBody = {
          design_id:        design_id ? Number(design_id) : null,
          guest_design_ref: guest_design_ref || null,
          source_type:      incomingSource,
          title:            String(title),
          image_url:        image_url || null,
          size:             String(size),
          quantity:         parseInt(quantity),
          unit_price:       parseFloat(unit_price),
        };
        const result = await apiFetch('/cart', { method: 'POST', body: JSON.stringify(dbBody) });
        if (result.ok) await syncFromDB();
      }
      return { success: true };
    }

    // ── NEW item ──────────────────────────────────────────────────────────────
    const tempId = '_tmp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const newItem = {
      _tempId:          tempId,
      dbCartId:         null,
      designId:         design_id ? String(design_id) : guest_design_ref,
      id:               design_id ? String(design_id) : guest_design_ref,
      design_id:        design_id || null,
      guest_design_ref: guest_design_ref || null,
      title,
      image:            image_url,
      size,
      quantity:         parseInt(quantity),
      basePrice:        parseFloat(unit_price),
      unitPrice:        parseFloat(unit_price),
      source:           incomingSource,
      source_type:      incomingSource,
    };
    localCart.push(newItem);
    setLocalCart(localCart);
    console.log('[CartSync] addItem: pushed new item tempId=' + tempId + '  cart size=' + localCart.length);

    if (!getToken()) {
      _promoteToUnsynced(tempId);
      console.warn('[CartSync] addItem: no token — localStorage only');
      return { success: true, localOnly: true };
    }

    const dbBody = {
      design_id:        design_id ? Number(design_id) : null,
      guest_design_ref: guest_design_ref || null,
      source_type:      incomingSource,
      title:            String(title),
      image_url:        image_url || null,
      size:             String(size),
      quantity:         parseInt(quantity),
      unit_price:       parseFloat(unit_price),
    };

    const result = await apiFetch('/cart', { method: 'POST', body: JSON.stringify(dbBody) });

    if (result.networkError) {
      _promoteToUnsynced(tempId); // Keep as offline fallback
      console.warn('[CartSync] addItem: backend unreachable — localStorage only');
      return { success: true, localOnly: true, error: 'Backend offline' };
    }

    if (!result.ok) {
      _removeByTempId(tempId); // Server rejected — remove ghost entry
      console.error('[CartSync] addItem: MySQL failed —', result.body.message);
      return { success: false, error: result.body.message };
    }

    // SUCCESS: Remove temp item, let syncFromDB add the authoritative DB version
    _removeByTempId(tempId);
    console.log('[CartSync] addItem: saved to MySQL, dbCartId=' + result.body.item?.id);
    await syncFromDB();
    return { success: true, item: result.body.item };
  }

  // ── removeItem ────────────────────────────────────────────────────────────────
  async function removeItem(dbCartId) {
    console.log(`[CartSync] removeItem() dbCartId=${dbCartId}`);
    setLocalCart(getLocalCart().filter(i => i.dbCartId !== dbCartId));
    if (!getToken() || !dbCartId) return { success: true, localOnly: true };
    const result = await apiFetch(`/cart/${dbCartId}`, { method: 'DELETE' });
    if (!result.ok && !result.networkError) console.error('[CartSync] removeItem: failed', result.body.message);
    await syncFromDB();
    return { success: result.ok || result.networkError };
  }

  // ── updateQty ─────────────────────────────────────────────────────────────────
  async function updateQty(dbCartId, quantity) {
    console.log(`[CartSync] updateQty() dbCartId=${dbCartId}  qty=${quantity}`);
    if (!getToken() || !dbCartId) {
      const c = getLocalCart();
      const item = c.find(i => i.dbCartId === dbCartId);
      if (item) item.quantity = parseInt(quantity);
      setLocalCart(c);
      return { success: true, localOnly: true };
    }
    const result = await apiFetch(`/cart/${dbCartId}`, {
      method: 'PUT', body: JSON.stringify({ quantity }),
    });
    if (!result.ok && !result.networkError) console.error('[CartSync] updateQty: failed', result.body.message);
    await syncFromDB();
    return { success: result.ok || result.networkError };
  }

  // ── checkout ──────────────────────────────────────────────────────────────────
  async function checkout() {
    console.log('[CartSync] checkout()');

    if (!getToken()) {
      alert('Please log in to place an order.');
      window.location.href = 'login.html';
      return { success: false };
    }

    const cart = getLocalCart();
    console.log('[CartSync] checkout: local cart has', cart.length, 'item(s)');

    if (cart.length === 0) {
      alert('Your cart is empty!');
      return { success: false };
    }

    const brokenCustomItems = cart.filter(item => inferItemSource(item) === 'custom' && !item.design_id);
    if (brokenCustomItems.length > 0) {
      alert('One or more custom designs were never saved correctly. Please re-save them from the design page before checkout.');
      return { success: false, error: 'Custom design missing design_id' };
    }

    // Push any genuinely unsynced items to MySQL before creating the order
    const unsyncedItems = cart.filter(i => !i.dbCartId && !i._tempId);
    if (unsyncedItems.length > 0) {
      console.log('[CartSync] checkout: pushing', unsyncedItems.length, 'unsynced item(s) to MySQL...');
      await pushLocalToDb();
    }

    console.log('[CartSync] checkout: calling POST /api/orders...');
    const result = await apiFetch('/orders', { method: 'POST', body: JSON.stringify({}) });

    if (result.networkError) {
      alert('Cannot reach the server.\nMake sure backend is running: ./start-backend.sh');
      return { success: false, error: 'Backend offline' };
    }

    if (!result.ok) {
      const msg = result.body.message || 'Unknown server error';
      console.error('[CartSync] checkout: order failed —', msg);
      alert('Order failed: ' + msg);
      return { success: false, error: msg };
    }

    const { order_id, total_price } = result.body;
    console.log(`[CartSync] checkout: Order #${order_id} created  total Rs.${total_price}`);

    setLocalCart([]);
    localStorage.removeItem('cart');

    alert('Order #' + order_id + ' placed!\nTotal: Rs.' + parseFloat(total_price).toLocaleString('en-IN'));
    window.location.href = 'orders.html';
    return { success: true, order_id, total_price };
  }

  // ── Auto-sync on page load ────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    updateNavCounter();
    if (getToken()) {
      syncFromDB().catch(err => console.error('[CartSync] auto-sync error:', err));
    } else {
      console.info('[CartSync] No token — showing localStorage cart only');
    }
  });

  return { addItem, removeItem, updateQty, checkout, syncFromDB, pushLocalToDb, getLocalCart, updateNavCounter };
})();
