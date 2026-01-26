// nav.js - Global navigation logic for MadebyU
// Redesigned with modern icons and highlighted logged-in state
// Provides consistent navigation across all pages with visual clarity

(function () {
  const currentUser = JSON.parse(localStorage.getItem('mby_user') || 'null');
  const mainNav = document.getElementById('main-nav');

  if (!mainNav) return; // Skip if no nav element

  // Determine current page for active link
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';

  // SVG Icons
  const icons = {
    design: `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 19l7 -7l-5 -5l-7 7v5h5z"></path>
      <path d="M13 5l5 5"></path>
    </svg>`,

    gallery: `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="7" height="7"></rect>
      <rect x="14" y="3" width="7" height="7"></rect>
      <rect x="14" y="14" width="7" height="7"></rect>
      <rect x="3" y="14" width="7" height="7"></rect>
    </svg>`,

    cart: `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="9" cy="21" r="1"></circle>
      <circle cx="20" cy="21" r="1"></circle>
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
    </svg>`,

    user: `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
      <circle cx="12" cy="7" r="4"></circle>
    </svg>`
  };

  // Build nav links in new order: Design, Gallery, Cart, Login/Username + Profile
  const navLinks = [
    {
      href: 'design.html',
      text: 'Design',
      icon: icons.design,
      active: currentPath === 'design.html'
    },
    {
      href: 'gallery.html',
      text: 'Gallery',
      icon: icons.gallery,
      active: currentPath === 'gallery.html'
    },
    {
      href: 'cart.html',
      text: 'Cart',
      icon: icons.cart,
      active: currentPath === 'cart.html'
    },
    {
      // When logged in, show username and link to community
      // When logged out, show Login button
      href: currentUser ? 'community.html' : 'login.html',
      text: currentUser ? currentUser.name : 'Login',
      icon: currentUser ? icons.user : null,
      active: currentPath === 'login.html' || currentPath === 'community.html' || currentPath === 'profile.html',
      class: currentUser ? 'nav-user-logged-in' : 'nav-login-btn'
    }
  ];

  // Render nav
  mainNav.innerHTML = navLinks.map(link => {
    const iconHTML = link.icon || '';

    return `<a href="${link.href}" class="nav-link${link.active ? ' active' : ''}${link.class ? ' ' + link.class : ''}">
      <span class="nav-link-content">
        ${iconHTML}
        <span class="nav-text">${link.text}</span>
      </span>
    </a>`;
  }).join('');
  // Add profile link for logged-in users
  if (currentUser) {
    const profileLink = document.createElement('a');
    profileLink.href = 'profile.html';
    profileLink.className = `nav-link${currentPath === 'profile.html' ? ' active' : ''} nav-profile-link`;
    profileLink.innerHTML = `
      <span class="nav-link-content">
        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="8" r="4"></circle>
          <path d="M4 20c0-3.314 3.58-6 8-6s8 2.686 8 6"></path>
        </svg>
        <span class="nav-text">My Profile</span>
      </span>
    </a>`;
    mainNav.appendChild(profileLink);
  }
  // Route protection for authenticated pages
  const protectedPages = ['community.html', 'profile.html', 'shop.html', 'cart.html', 'orders.html'];
  if (protectedPages.includes(currentPath) && !currentUser) {
    window.location.href = 'login.html';
  }
})();