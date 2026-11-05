/**
 * likeSync.js — Like/unlike any design or community post, synced to MySQL
 *
 * PUBLIC API:
 *   LikeSync.toggle(postRef)          — toggle like, returns { liked, count }
 *   LikeSync.getCount(postRef)        — get like count from DB
 *   LikeSync.isLiked(postRef)         — check localStorage cache
 *   LikeSync.updateButtonUI(btn, liked, count) — update button visuals
 */

const LikeSync = (() => {
  const API = 'http://localhost:5001/api';
  const CACHE_KEY = 'mby_likes';   // localStorage key for like state cache

  function getToken() {
    return localStorage.getItem('token') || null;
  }

  function authHeaders() {
    const token = getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  // ── Local cache helpers ──────────────────────────────────────────────────────
  function getLikeCache() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function setCacheEntry(postRef, liked, count) {
    const cache = getLikeCache();
    cache[postRef] = { liked: !!liked, count: parseInt(count) || 0 };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  }

  function isLiked(postRef) {
    const cache = getLikeCache();
    return !!(cache[postRef] && cache[postRef].liked);
  }

  function getCachedCount(postRef) {
    const cache = getLikeCache();
    return cache[postRef] ? cache[postRef].count : 0;
  }

  // ── Toggle like (optimistic + DB) ────────────────────────────────────────────
  async function toggle(postRef) {
    console.log(`[LikeSync] toggle()  postRef=${postRef}`);

    if (!postRef) {
      console.error('[LikeSync] toggle: postRef is required');
      return null;
    }

    // Optimistic update in cache
    const currentlyLiked = isLiked(postRef);
    const currentCount = getCachedCount(postRef);
    const newLiked = !currentlyLiked;
    const optimisticCount = newLiked ? currentCount + 1 : Math.max(0, currentCount - 1);
    setCacheEntry(postRef, newLiked, optimisticCount);

    if (!getToken()) {
      console.warn('[LikeSync] toggle: no token — like only cached locally');
      return { liked: newLiked, count: optimisticCount, localOnly: true };
    }

    try {
      const res = await fetch(`${API}/likes/toggle`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ post_ref: postRef }),
      });

      console.log(`[LikeSync] POST /api/likes/toggle → HTTP ${res.status}`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        console.error('[LikeSync] Server rejected toggle:', data.message);
        // Revert optimistic update
        setCacheEntry(postRef, currentlyLiked, currentCount);
        return { liked: currentlyLiked, count: currentCount, error: data.message };
      }

      // Confirm with server response
      setCacheEntry(postRef, data.liked, data.count);
      console.log(`[LikeSync] Like toggled ✅  liked=${data.liked}  count=${data.count}`);
      return { liked: data.liked, count: data.count };
    } catch (err) {
      console.error('[LikeSync] Network error during toggle():', err);
      // Revert on error
      setCacheEntry(postRef, currentlyLiked, currentCount);
      return { liked: currentlyLiked, count: currentCount, error: err.message };
    }
  }

  // ── Get count from DB ────────────────────────────────────────────────────────
  async function getCount(postRef) {
    if (!getToken()) {
      return { count: getCachedCount(postRef), liked: isLiked(postRef) };
    }
    try {
      const res = await fetch(`${API}/likes/${encodeURIComponent(postRef)}`, {
        method: 'GET',
        headers: authHeaders(),
      });
      if (!res.ok) return { count: getCachedCount(postRef), liked: isLiked(postRef) };
      const data = await res.json();
      setCacheEntry(postRef, data.liked, data.count);
      return { count: data.count, liked: data.liked };
    } catch {
      return { count: getCachedCount(postRef), liked: isLiked(postRef) };
    }
  }

  // ── Update button/icon UI ────────────────────────────────────────────────────
  function updateButtonUI(element, liked, count) {
    if (!element) return;

    // Update SVG fill
    const svg = element.querySelector('svg, .like-icon');
    if (svg) {
      svg.setAttribute('fill', liked ? 'currentColor' : 'none');
      svg.classList.toggle('active', liked);
      element.style.color = liked ? '#e11d48' : '';
    }

    // Update count text
    const countEl = element.querySelector('.like-count');
    if (countEl) {
      countEl.textContent = count;
    }

    // Update aria
    element.setAttribute('aria-pressed', liked ? 'true' : 'false');
  }

  return { toggle, getCount, isLiked, getCachedCount, updateButtonUI, setCacheEntry };
})();
