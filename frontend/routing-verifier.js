// routing-verifier.js — Comprehensive routing and cart state verification
// Logs routing errors, cart state issues, and profile routing problems to console
// Include this AFTER nav.js on all pages

(function () {
  const logger = {
    error: (msg, data) => console.error(`[MadebyU Routing Error] ${msg}`, data || ''),
    warn: (msg, data) => console.warn(`[MadebyU Routing Warning] ${msg}`, data || ''),
    info: (msg, data) => console.info(`[MadebyU Routing Info] ${msg}`, data || ''),
    success: (msg, data) => console.log(`%c[MadebyU Routing] ✓ ${msg}`, 'color: green;', data || '')
  };

  // ========================================
  // ROUTE DEFINITIONS
  // ========================================
  const ROUTES = {
    public: ['index.html', 'login.html'],
    protected: ['community.html', 'profile.html', 'shop.html', 'cart.html', 'orders.html', 'design.html', 'gallery.html', 'creator-profile.html'],
    profileRoutes: {
      'profile.html': 'profile.html',
      '/profile/me': 'profile.html',
      'design.html': 'design.html'
    }
  };

  // ========================================
  // AUTHENTICATION STATE
  // ========================================
  const currentUser = JSON.parse(localStorage.getItem('mby_user') || 'null');
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';

  logger.info('Page Load', { currentPath, isAuthenticated: !!currentUser });

  // ========================================
  // 1. ROUTE PROTECTION VERIFICATION
  // ========================================
  function verifyRouteProtection() {
    const isProtected = ROUTES.protected.includes(currentPath);
    
    if (isProtected && !currentUser) {
      logger.error('Protected route accessed without authentication', {
        page: currentPath,
        redirect: 'login.html'
      });
      return false;
    }

    if (isProtected && currentUser) {
      logger.success('Protected route verified', { page: currentPath, user: currentUser.email });
      return true;
    }

    if (ROUTES.public.includes(currentPath)) {
      logger.success('Public route verified', { page: currentPath });
      return true;
    }

    logger.warn('Unknown route', { page: currentPath });
    return true; // Allow unknown routes
  }

  // ========================================
  // 2. CART FUNCTIONALITY VERIFICATION
  // ========================================
  function verifyCartFunctionality() {
    try {
      const cart = JSON.parse(localStorage.getItem('mby_cart') || '[]');
      
      // Validate cart structure
      if (!Array.isArray(cart)) {
        logger.error('Cart is not an array', { cart });
        return false;
      }

      cart.forEach((item, idx) => {
        if (!item.designId || !item.size || typeof item.quantity !== 'number') {
          logger.warn('Invalid cart item structure', { index: idx, item });
        }
      });

      logger.success('Cart state verified', { itemCount: cart.length });
      return true;
    } catch (e) {
      logger.error('Cart parsing failed', { error: e.message });
      return false;
    }
  }

  // ========================================
  // 3. CART ADD FUNCTIONALITY VERIFICATION
  // ========================================
  function verifyCartAddFunctions() {
    const cartButtons = document.querySelectorAll('[onclick*="addToCart"], [onclick*="add.*Cart"]');
    
    if (cartButtons.length === 0 && (currentPath === 'design.html' || currentPath === 'community.html' || currentPath === 'gallery.html')) {
      logger.warn('No cart add buttons found on cart-enabled page', { page: currentPath });
      return false;
    }

    // Check if addToCart functions are available
    const requiredFunctions = ['addToCart', 'addCurrentDesignToCart'];
    const missingFunctions = requiredFunctions.filter(fn => typeof window[fn] !== 'function');
    
    if (missingFunctions.length > 0) {
      logger.warn('Cart functions not available', { missing: missingFunctions, available: requiredFunctions });
    } else {
      logger.success('Cart functions available', { functions: requiredFunctions });
    }

    return true;
  }

  // ========================================
  // 4. PROFILE ROUTING VERIFICATION
  // ========================================
  function verifyProfileRouting() {
    if (!currentUser) {
      logger.info('User not authenticated, profile routing skipped');
      return true;
    }

    // Check for profile links
    const profileLinks = document.querySelectorAll('a[href="profile.html"], a[href="/profile/me"], a[href="design.html"]');
    
    profileLinks.forEach((link, idx) => {
      const href = link.getAttribute('href');
      if (!href) {
        logger.warn('Profile link missing href', { index: idx, link: link.outerHTML });
      }
    });

    // Check user role
    const hasDesigns = checkUserHasDesigns();
    logger.success('Profile routing verified', { 
      userEmail: currentUser.email,
      isCreator: hasDesigns
    });

    return true;
  }

  function checkUserHasDesigns() {
    try {
      const userId = 'u_' + btoa(currentUser.email).replace(/=+$/, '').slice(0, 8);
      const allDesigns = JSON.parse(localStorage.getItem('mby_designs') || '{}');
      return allDesigns[userId] && allDesigns[userId].length > 0;
    } catch (e) {
      logger.warn('Could not check user designs', { error: e.message });
      return false;
    }
  }

  // ========================================
  // 5. LINK VALIDATION VERIFICATION
  // ========================================
  function verifyLinkValidation() {
    const allLinks = document.querySelectorAll('a[href]');
    const issues = [];

    allLinks.forEach((link, idx) => {
      const href = link.getAttribute('href');
      
      // Check for invalid href patterns
      if (href && (href.startsWith('undefined') || href === '#' || href === '' || href === '/')) {
        issues.push({
          index: idx,
          href,
          text: link.textContent.substring(0, 50)
        });
      }

      // Check for unintended redirects (links that might break navigation)
      if (href === 'login.html' && currentUser) {
        logger.warn('Potential unintended logout link', {
          index: idx,
          linkText: link.textContent,
          userAuthenticated: true
        });
      }
    });

    if (issues.length > 0) {
      logger.error('Invalid links found', { count: issues.length, issues });
      return false;
    } else {
      logger.success('All links validated', { totalLinks: allLinks.length });
      return true;
    }
  }

  // ========================================
  // 6. NAVIGATION STATE VERIFICATION
  // ========================================
  function verifyNavigationState() {
    const mainNav = document.getElementById('main-nav');
    if (!mainNav) {
      logger.warn('Navigation element not found');
      return false;
    }

    const navLinks = mainNav.querySelectorAll('a');
    
    if (currentUser) {
      // Check for My Profile link in authenticated state
      const hasProfileLink = Array.from(navLinks).some(link => 
        link.textContent.includes('Profile') || link.href.includes('profile')
      );
      
      if (!hasProfileLink) {
        logger.warn('My Profile link missing in authenticated state');
      } else {
        logger.success('My Profile link present', { authenticated: true });
      }
    } else {
      // Check for Login link in unauthenticated state
      const hasLoginLink = Array.from(navLinks).some(link => 
        link.textContent.includes('Login') || link.href.includes('login')
      );
      
      if (!hasLoginLink) {
        logger.warn('Login link missing in unauthenticated state');
      } else {
        logger.success('Login link present', { authenticated: false });
      }
    }

    return true;
  }

  // ========================================
  // 7. RUN ALL VERIFICATIONS
  // ========================================
  function runAllVerifications() {
    logger.info('='.repeat(60));
    logger.info('STARTING ROUTING & CART VERIFICATION');
    logger.info('='.repeat(60));

    const results = {
      routeProtection: verifyRouteProtection(),
      cartFunctionality: verifyCartFunctionality(),
      cartAddFunctions: verifyCartAddFunctions(),
      profileRouting: verifyProfileRouting(),
      linkValidation: verifyLinkValidation(),
      navigationState: verifyNavigationState()
    };

    const allPassed = Object.values(results).every(r => r !== false);

    logger.info('='.repeat(60));
    logger.info('VERIFICATION SUMMARY', results);
    logger.info('='.repeat(60));

    if (allPassed) {
      logger.success('ALL VERIFICATIONS PASSED');
    } else {
      logger.error('SOME VERIFICATIONS FAILED - Check console for details');
    }

    // Attach to window for manual inspection
    window.__MadebyUReverifications = {
      results,
      currentPath,
      isAuthenticated: !!currentUser,
      timestamp: new Date().toISOString()
    };

    return results;
  }

  // ========================================
  // ERROR HANDLER FOR NAVIGATION EVENTS
  // ========================================
  function setupErrorHandlers() {
    // Monitor for unexpected redirects
    const originalReplace = window.location.replace;
    const originalHref = Object.getOwnPropertyDescriptor(window.location, 'href').set;

    Object.defineProperty(window.location, 'href', {
      set: function(url) {
        logger.info('Navigation triggered', { targetUrl: url, from: currentPath });
        originalHref.call(window.location, url);
      },
      configurable: true
    });

    window.location.replace = function(url) {
      logger.info('Location.replace triggered', { targetUrl: url, from: currentPath });
      return originalReplace.call(window.location, url);
    };
  }

  // ========================================
  // INITIALIZATION
  // ========================================
  setupErrorHandlers();
  
  // Run verifications when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAllVerifications);
  } else {
    runAllVerifications();
  }

  // Expose verification API
  window.__MadebyURoutingAPI = {
    verify: runAllVerifications,
    logger,
    checkCart: verifyCartFunctionality,
    checkRoutes: verifyRouteProtection,
    checkLinks: verifyLinkValidation,
    checkNav: verifyNavigationState
  };

})();
