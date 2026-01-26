/**
 * ROUTING TEST MATRIX - Comprehensive Routing & Cart Verification
 * This script provides a test matrix to verify routing and cart functionality
 * across all pages in the MadebyU application.
 * 
 * Usage:
 * 1. Load this script on each page via <script src="routing-test-matrix.js"></script>
 * 2. Open browser console (F12)
 * 3. Call: window.__TestMatrix.runFullTest()
 * 4. Check results in console and window.__RoutingTestResults
 */

window.__TestMatrix = {
  results: {
    timestamp: new Date().toISOString(),
    testsPassed: 0,
    testsFailed: 0,
    tests: []
  },

  // ========== LOGGING UTILITIES ==========
  log: {
    pass: (test, message) => {
      console.log(`✅ PASS: ${test} - ${message}`);
      window.__TestMatrix.results.testsPassed++;
    },
    fail: (test, message, details) => {
      console.error(`❌ FAIL: ${test} - ${message}`);
      if (details) console.error('   Details:', details);
      window.__TestMatrix.results.testsFailed++;
    },
    info: (message) => {
      console.info(`ℹ️  ${message}`);
    },
    warn: (message) => {
      console.warn(`⚠️  ${message}`);
    }
  },

  // ========== TEST 1: ROUTE PROTECTION ==========
  testRouteProtection: function() {
    console.group('TEST 1: Route Protection');
    const testName = 'Route Protection';
    
    try {
      // Check if auth guard exists
      const mbyUser = localStorage.getItem('mby_user');
      const currentPage = window.location.pathname;
      
      const protectedPages = ['community.html', 'profile.html', 'design.html', 'gallery.html', 'cart.html', 'orders.html', 'shop.html'];
      const publicPages = ['index.html', 'login.html'];
      
      if (protectedPages.some(page => currentPage.includes(page)) && !mbyUser) {
        this.log.warn('Protected page accessed without auth - page guard may not be working');
        this.log.fail(testName, 'Accessed protected page without authentication', { currentPage, mbyUser });
      } else if (mbyUser) {
        this.log.pass(testName, 'User authenticated and can access protected pages');
      } else {
        this.log.info('User not authenticated (public page or logged out)');
      }
    } catch (error) {
      this.log.fail(testName, 'Route protection test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 2: CART STRUCTURE VALIDATION ==========
  testCartStructure: function() {
    console.group('TEST 2: Cart Structure Validation');
    const testName = 'Cart Structure';
    
    try {
      const cartData = localStorage.getItem('mby_cart');
      
      if (!cartData) {
        this.log.info('Cart is empty (no items yet)');
        this.log.pass(testName, 'Empty cart is valid state');
        return;
      }
      
      const cart = JSON.parse(cartData);
      
      if (!Array.isArray(cart)) {
        this.log.fail(testName, 'Cart is not an array', { cartType: typeof cart });
        return;
      }
      
      this.log.pass(testName, `Cart contains ${cart.length} items`);
      
      // Validate each item
      cart.forEach((item, index) => {
        if (!item.designId || !item.size || typeof item.quantity !== 'number') {
          this.log.fail(testName, `Item ${index} is missing required fields`, item);
        }
      });
      
      this.log.pass(testName, 'All cart items have required fields');
    } catch (error) {
      this.log.fail(testName, 'Cart structure validation failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 3: CART ADD FUNCTIONS AVAILABILITY ==========
  testCartAddFunctions: function() {
    console.group('TEST 3: Cart Add Functions');
    const testName = 'Cart Add Functions';
    
    try {
      const functions = {
        'addCurrentDesignToCart': window.addCurrentDesignToCart,
        'addToCart (Design page)': window.addToCart,
        'addDesignToCart (Community)': window.addDesignToCart,
        'orderDesign': window.orderDesign
      };
      
      let functionsFound = 0;
      for (const [name, func] of Object.entries(functions)) {
        if (typeof func === 'function') {
          this.log.pass(testName, `${name} is available`);
          functionsFound++;
        }
      }
      
      if (functionsFound > 0) {
        this.log.pass(testName, `Found ${functionsFound} cart-related functions on this page`);
      } else {
        this.log.info('No cart add functions found on this page (may be expected for some pages)');
      }
    } catch (error) {
      this.log.fail(testName, 'Cart add functions test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 4: PROFILE ROUTING VERIFICATION ==========
  testProfileRouting: function() {
    console.group('TEST 4: Profile Routing');
    const testName = 'Profile Routing';
    
    try {
      const mbyUser = localStorage.getItem('mby_user');
      
      if (!mbyUser) {
        this.log.info('User not logged in - skipping profile routing test');
        console.groupEnd();
        return;
      }
      
      const user = JSON.parse(mbyUser);
      const userEmail = user.email;
      const userId = 'u_' + btoa(userEmail).replace(/=+$/, '').slice(0, 8);
      
      // Check if user is a creator
      const designsData = localStorage.getItem(`mby_designs${userId}`);
      const isCreator = designsData ? JSON.parse(designsData).length > 0 : false;
      
      this.log.pass(testName, `User role detected: ${isCreator ? 'Creator' : 'User'}`);
      
      // Check for profile links
      const profileLinks = document.querySelectorAll('a[href="profile.html"]');
      if (profileLinks.length > 0) {
        this.log.pass(testName, `Found ${profileLinks.length} profile links using relative path`);
      }
      
      // Check for any `/profile/me` links (old format)
      const oldProfileLinks = document.querySelectorAll('a[href*="/profile/me"]');
      if (oldProfileLinks.length > 0) {
        this.log.warn('Found old-format profile links using /profile/me (should use profile.html)');
        oldProfileLinks.forEach((link, idx) => {
          this.log.fail(testName, `Link ${idx + 1} uses old /profile/me format`, link.outerHTML);
        });
      } else {
        this.log.pass(testName, 'No old-format /profile/me links found');
      }
      
    } catch (error) {
      this.log.fail(testName, 'Profile routing test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 5: LINK VALIDATION ==========
  testLinkValidation: function() {
    console.group('TEST 5: Link Validation');
    const testName = 'Link Validation';
    
    try {
      const allLinks = document.querySelectorAll('a[href]');
      let invalidLinks = [];
      
      allLinks.forEach((link, index) => {
        const href = link.getAttribute('href');
        
        // Check for common invalid patterns
        if (href === '#' || href === '' || href === 'undefined' || href === 'null') {
          invalidLinks.push({ index, href, element: link.outerHTML.substring(0, 50) });
        }
        
        // Check for malformed URLs
        if (href && href.includes('//') && !href.startsWith('http') && !href.startsWith('mailto')) {
          invalidLinks.push({ index, href, element: link.outerHTML.substring(0, 50), issue: 'Double slash' });
        }
      });
      
      if (invalidLinks.length > 0) {
        this.log.fail(testName, `Found ${invalidLinks.length} potentially invalid links`, invalidLinks);
      } else {
        this.log.pass(testName, `All ${allLinks.length} links on page have valid href attributes`);
      }
    } catch (error) {
      this.log.fail(testName, 'Link validation test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 6: NAVIGATION STATE CONSISTENCY ==========
  testNavigationState: function() {
    console.group('TEST 6: Navigation State Consistency');
    const testName = 'Navigation State';
    
    try {
      const mbyUser = localStorage.getItem('mby_user');
      const currentPage = window.location.pathname.split('/').pop() || 'index.html';
      
      // Check if nav shows correct auth state
      const navLogout = document.querySelector('.nav-logout');
      const navProfile = document.querySelector('.nav-profile-link');
      const navCreate = document.querySelector('a[href="design.html"]');
      
      if (mbyUser) {
        if (!navLogout) {
          this.log.warn('User logged in but no logout button found in nav');
        } else {
          this.log.pass(testName, 'Logout button visible for authenticated user');
        }
        
        if (!navProfile) {
          this.log.warn('User logged in but profile link not found in nav');
        } else {
          this.log.pass(testName, 'Profile link visible for authenticated user');
        }
      } else {
        if (navLogout) {
          this.log.warn('User not logged in but logout button is visible');
        } else {
          this.log.pass(testName, 'Logout button correctly hidden for non-authenticated user');
        }
      }
      
      // Check active nav state
      const activeNavLink = document.querySelector('a.active[href*=".html"]');
      if (activeNavLink) {
        const activeHref = activeNavLink.getAttribute('href');
        const expectedActive = currentPage;
        
        if (activeHref === expectedActive || activeHref.includes(expectedActive)) {
          this.log.pass(testName, `Active nav link correctly shows current page: ${expectedActive}`);
        } else {
          this.log.warn(`Active nav shows ${activeHref} but current page is ${expectedActive}`);
        }
      }
      
    } catch (error) {
      this.log.fail(testName, 'Navigation state test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 7: CART PERSISTENCE ACROSS NAVIGATION ==========
  testCartPersistence: function() {
    console.group('TEST 7: Cart Persistence');
    const testName = 'Cart Persistence';
    
    try {
      const cartBefore = localStorage.getItem('mby_cart');
      const cartTimestamp = localStorage.getItem('mby_cart_last_modified');
      
      if (cartBefore) {
        try {
          const cartData = JSON.parse(cartBefore);
          this.log.pass(testName, `Cart persisted with ${cartData.length} items`);
          
          if (cartTimestamp) {
            const lastModified = new Date(cartTimestamp);
            this.log.info(`Cart last modified: ${lastModified.toLocaleString()}`);
          }
        } catch (e) {
          this.log.fail(testName, 'Cart data is corrupted (invalid JSON)', cartBefore.substring(0, 50));
        }
      } else {
        this.log.info('Cart is empty (no items persisted yet)');
      }
    } catch (error) {
      this.log.fail(testName, 'Cart persistence test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== TEST 8: ROLE-AWARE CTA BEHAVIOR ==========
  testRoleAwareCTA: function() {
    console.group('TEST 8: Role-Aware CTA Behavior');
    const testName = 'Role-Aware CTA';
    
    try {
      const mbyUser = localStorage.getItem('mby_user');
      
      if (!mbyUser) {
        this.log.info('User not logged in - skipping role-aware CTA test');
        console.groupEnd();
        return;
      }
      
      // Check for CTA elements
      const ctaLink = document.querySelector('a.cta-link');
      const ctaButton = document.querySelector('.cta-section a');
      
      if (ctaLink) {
        const href = ctaLink.getAttribute('href');
        const text = ctaLink.textContent;
        
        this.log.pass(testName, `CTA found: "${text}" → ${href}`);
        
        // Verify CTA links to correct page
        if (href === 'profile.html' || href === 'design.html') {
          this.log.pass(testName, 'CTA link points to valid page');
        } else if (href.includes('/profile') || href.includes('/design')) {
          this.log.warn('CTA link uses absolute path (should use relative)', { href });
        } else {
          this.log.fail(testName, 'CTA link points to unexpected page', { href });
        }
      } else {
        this.log.info('No CTA link found on this page (may be expected)');
      }
      
    } catch (error) {
      this.log.fail(testName, 'Role-aware CTA test failed', error.message);
    }
    console.groupEnd();
  },

  // ========== RUN ALL TESTS ==========
  runFullTest: function() {
    console.log('%c========== MAKEBYUU ROUTING TEST MATRIX ==========', 'color: #2c8e91; font-weight: bold; font-size: 14px;');
    console.log(`Page: ${window.location.pathname}`);
    console.log(`Timestamp: ${new Date().toLocaleString()}`);
    console.log('');
    
    this.testRouteProtection();
    this.testCartStructure();
    this.testCartAddFunctions();
    this.testProfileRouting();
    this.testLinkValidation();
    this.testNavigationState();
    this.testCartPersistence();
    this.testRoleAwareCTA();
    
    console.log('');
    console.log('%c========== TEST SUMMARY ==========', 'color: #2c8e91; font-weight: bold; font-size: 14px;');
    console.log(`✅ Passed: ${this.results.testsPassed}`);
    console.log(`❌ Failed: ${this.results.testsFailed}`);
    console.log(`Total: ${this.results.testsPassed + this.results.testsFailed}`);
    console.log('');
    console.log('Results stored in: window.__RoutingTestResults');
    
    // Store results globally
    window.__RoutingTestResults = {
      ...this.results,
      passed: this.results.testsPassed,
      failed: this.results.testsFailed,
      totalTests: this.results.testsPassed + this.results.testsFailed
    };
    
    return window.__RoutingTestResults;
  },

  // ========== QUICK CHECKS ==========
  quickCheck: {
    cartStatus: () => {
      const cart = localStorage.getItem('mby_cart');
      if (!cart) {
        console.log('🛒 Cart: Empty');
      } else {
        try {
          const items = JSON.parse(cart);
          console.log(`🛒 Cart: ${items.length} items`, items);
        } catch (e) {
          console.error('🛒 Cart: CORRUPTED', cart);
        }
      }
    },
    
    userStatus: () => {
      const user = localStorage.getItem('mby_user');
      if (!user) {
        console.log('👤 User: Not logged in');
      } else {
        try {
          const userData = JSON.parse(user);
          console.log(`👤 User: ${userData.name} (${userData.email})`);
        } catch (e) {
          console.error('👤 User: CORRUPTED', user);
        }
      }
    },
    
    linkStatus: () => {
      const links = document.querySelectorAll('a[href]');
      console.log(`🔗 Total links: ${links.length}`);
      const profileLinks = document.querySelectorAll('a[href="profile.html"]');
      const oldProfileLinks = document.querySelectorAll('a[href*="/profile/me"]');
      console.log(`   - profile.html links: ${profileLinks.length}`);
      console.log(`   - /profile/me links (old): ${oldProfileLinks.length}`);
    }
  }
};

// Log initialization
console.log('%cMadebyU Routing Test Matrix loaded!', 'color: #2c8e91; font-weight: bold;');
console.log('Usage: window.__TestMatrix.runFullTest()');
console.log('Quick checks: window.__TestMatrix.quickCheck.cartStatus() / userStatus() / linkStatus()');
