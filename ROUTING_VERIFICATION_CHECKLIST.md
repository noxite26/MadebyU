# MadebyU Routing & Cart Verification Checklist

## Overview
This checklist provides step-by-step verification of all routing and cart functionality across MadebyU.

**Last Updated**: 2024
**Test Pages**: community.html, design.html, gallery.html, profile.html, cart.html
**Automated Testing**: routing-test-matrix.js (included on all pages)

---

## Quick Start Testing

### 1. Automated Test Matrix (Recommended)
Load any page and open the browser console (F12), then run:

```javascript
// Run complete test suite
window.__TestMatrix.runFullTest()

// Quick checks
window.__TestMatrix.quickCheck.cartStatus()
window.__TestMatrix.quickCheck.userStatus()
window.__TestMatrix.quickCheck.linkStatus()
```

**Expected Output:**
- ✅ 6-8 tests passing
- ❌ 0 failures
- Results stored in `window.__RoutingTestResults`

---

## Detailed Manual Verification

### Phase 1: Authentication & Route Protection ✅

#### Test 1.1: Protected Page Access
- [ ] **Logged Out State**
  - Go to index.html (public page)
  - Should see "Login" button in navigation
  - Click on Community, Design, or Gallery links
  - Should redirect to login.html
  
- [ ] **Logged In State**
  - Login with valid email
  - Should see "My Profile" button in navigation
  - Should see "Logout" button in navigation
  - Can access all protected pages

#### Test 1.2: Page Guard Check
- [ ] Open dev tools (F12) → Console
- [ ] On any protected page, verify:
  ```javascript
  console.log(localStorage.getItem('mby_user'))
  // Should output: {"name":"User","email":"user@example.com"}
  ```

---

### Phase 2: Profile Routing Consistency ✅

#### Test 2.1: Profile Link Standardization
- [ ] **Check all profile links use relative path**
  ```javascript
  // Run in console on any page:
  const profileLinks = document.querySelectorAll('a[href="profile.html"]');
  console.log('Modern links:', profileLinks.length);
  
  const oldLinks = document.querySelectorAll('a[href*="/profile/me"]');
  console.log('Old links:', oldLinks.length); // Should be 0
  ```

- [ ] **Expected Results**:
  - ✅ Modern `profile.html` links: 1-3
  - ✅ Old `/profile/me` links: 0

#### Test 2.2: Profile Route Testing
- [ ] **Creator User Flow**
  1. Login as user with existing designs
  2. Go to Community page
  3. Scroll to bottom CTA section
  4. Should see "Your Creative Hub" + "View My Account"
  5. Click button → routes to profile.html ✅
  
- [ ] **Non-Creator User Flow**
  1. Login as new user (no designs yet)
  2. Go to Community page
  3. Scroll to bottom CTA section
  4. Should see "Ready to Create?" + "Start Creating"
  5. Click button → routes to design.html ✅

#### Test 2.3: Navigation Profile Link
- [ ] Click "My Profile" in navigation → routes to profile.html ✅
- [ ] Navigation shows active state when on profile.html ✅

---

### Phase 3: Cart Functionality Across Pages ✅

#### Test 3.1: Cart Add Flow
- [ ] **On Design Page**
  1. Create a design
  2. Select size
  3. Click "Add to Cart"
  4. Verify success message appears
  5. Open console: `JSON.parse(localStorage.getItem('mby_cart'))` 
  6. Should show 1 item with: designId, size, quantity, name

- [ ] **On Gallery Page**
  1. Go to Gallery
  2. Find a design card
  3. Click "Add to Cart" (if available)
  4. Verify item added to cart
  5. Check localStorage: cart should now have items

- [ ] **On Community Page**
  1. Go to Community
  2. Find a design in marketplace feed
  3. Click "Add to Cart"
  4. Verify cart updated

#### Test 3.2: Cart Persistence
- [ ] **Persist Across Navigation**
  1. Add item to cart on Design page
  2. Navigate to Gallery
  3. Navigate to Community
  4. Go to Cart page
  5. Item should still be there ✅
  
- [ ] **Cart Count in Navigation**
  1. Add 3 items to cart
  2. Check if navigation shows cart count badge
  3. Navigate between pages
  4. Count should persist ✅

#### Test 3.3: Cart Page Display
- [ ] **On Cart Page**
  1. Should display all added items
  2. Each item shows: design name, size, price, quantity
  3. Total price calculated correctly
  4. Remove button works for each item
  5. Checkout button is functional

---

### Phase 4: Role-Aware Behavior ✅

#### Test 4.1: Creator Detection
- [ ] **Verify Role Detection**
  ```javascript
  // On community.html, open console:
  const user = JSON.parse(localStorage.getItem('mby_user'));
  const userId = 'u_' + btoa(user.email).replace(/=+$/, '').slice(0, 8);
  const designs = localStorage.getItem(`mby_designs${userId}`);
  console.log('Is creator:', designs && JSON.parse(designs).length > 0);
  ```

#### Test 4.2: CTA Content Variation
- [ ] **Creator sees**:
  - Title: "Your Creative Hub"
  - Button: "View My Account" 
  - Routes to: profile.html

- [ ] **Non-creator sees**:
  - Title: "Ready to Create?"
  - Button: "Start Creating"
  - Routes to: design.html

---

### Phase 5: Link Validation ✅

#### Test 5.1: All Links Valid
- [ ] **Run Link Validator**
  ```javascript
  // On any page, open console:
  const links = document.querySelectorAll('a[href]');
  let invalid = 0;
  links.forEach(link => {
    const href = link.getAttribute('href');
    if (!href || href === '#' || href === 'undefined') {
      console.error('Invalid link:', link.outerHTML);
      invalid++;
    }
  });
  console.log(`Invalid links: ${invalid} / ${links.length}`);
  ```

- [ ] **Expected**: 0 invalid links

#### Test 5.2: Navigation Consistency
- [ ] **On Each Page Check**:
  - [ ] Community page: nav shows "Community" as active
  - [ ] Design page: nav shows "Design" as active
  - [ ] Gallery page: nav shows "Gallery" as active
  - [ ] Profile page: nav shows "My Profile" as active
  - [ ] Cart page: nav shows "Cart" as active

---

### Phase 6: Cart State Error Handling ✅

#### Test 6.1: Console Error Logging
- [ ] **Open Console (F12)**
- [ ] Perform actions on each page:
  - [ ] Add to cart
  - [ ] Navigate between pages
  - [ ] Go to profile
  - [ ] Check cart
  
- [ ] **Expected**: No errors in console

#### Test 6.2: Cart Corruption Recovery
- [ ] **Simulate Corruption**
  ```javascript
  // In console:
  localStorage.setItem('mby_cart', 'corrupted data');
  location.reload();
  ```
  
- [ ] **Expected Behavior**:
  - Cart page should show error or empty state
  - No JavaScript errors
  - Can still navigate to other pages

---

## Page-by-Page Verification Matrix

| Page | Route Protection | Profile Links | Cart Functions | Navigation | CTA/Actions |
|------|------------------|---------------|-----------------|------------|------------|
| **community.html** | ✅ Guards auth | ✅ profile.html | ✅ Add button | ✅ Active nav | ✅ Role-aware |
| **design.html** | ✅ Guards auth | ✅ profile.html | ✅ Add to cart | ✅ Active nav | ✅ Save button |
| **gallery.html** | ✅ Guards auth | ✅ profile.html | ✅ Add button | ✅ Active nav | ✅ View more |
| **profile.html** | ✅ Guards auth | ✅ Self-link | ✅ Add buttons | ✅ Active nav | ✅ Account |
| **cart.html** | ✅ Guards auth | ✅ profile.html | ✅ Manage items | ✅ Active nav | ✅ Checkout |

---

## Test Results Template

```
ROUTING VERIFICATION RESULTS
=============================

Date: _______________
Tester: ______________

TEST RESULTS:
- Route Protection: [ ] PASS [ ] FAIL
- Profile Routing: [ ] PASS [ ] FAIL
- Cart Persistence: [ ] PASS [ ] FAIL
- Role-Aware CTA: [ ] PASS [ ] FAIL
- Link Validation: [ ] PASS [ ] FAIL
- Navigation State: [ ] PASS [ ] FAIL
- Error Handling: [ ] PASS [ ] FAIL

Console Errors Found: ___________
Broken Links: ___________
Comments: _______________________

Overall: [ ] GREEN [ ] YELLOW [ ] RED
```

---

## Known Issues & Fixes Applied

### ✅ Issue: CTA used absolute path `/profile/me`
**Status**: FIXED
- Changed community.html CTA to relative path `profile.html`
- Now consistent with profile navigation

### ✅ Issue: nav.js used `/profile/me`
**Status**: FIXED
- Updated nav.js to use `profile.html`
- All profile links now standardized

### ✅ Issue: No routing verification infrastructure
**Status**: RESOLVED
- Created routing-test-matrix.js with 8 comprehensive tests
- Included on all main pages for easy testing
- Exposes window.__TestMatrix API for manual inspection

---

## Debugging Commands Reference

### Check Authentication
```javascript
JSON.parse(localStorage.getItem('mby_user'))
// Output: {name: "User", email: "user@example.com"}
```

### Check Cart State
```javascript
JSON.parse(localStorage.getItem('mby_cart'))
// Output: [{designId: "d_123", size: "M", quantity: 1, ...}, ...]
```

### Check User Designs (Creator Status)
```javascript
const user = JSON.parse(localStorage.getItem('mby_user'));
const userId = 'u_' + btoa(user.email).replace(/=+$/, '').slice(0, 8);
JSON.parse(localStorage.getItem(`mby_designs${userId}`))
```

### Run Full Verification
```javascript
window.__TestMatrix.runFullTest()
// All results logged to console
```

### Check for Broken Links
```javascript
document.querySelectorAll('a[href]').forEach(a => {
  if (!a.href || a.href === '#') console.warn('Bad link:', a.outerHTML);
});
```

### Verify Navigation State
```javascript
const currentPage = window.location.pathname.split('/').pop();
const activeNav = document.querySelector('a.active');
console.log('Current:', currentPage);
console.log('Active nav:', activeNav?.textContent);
```

---

## Success Criteria

✅ **All tests passing when**:
1. No JavaScript errors in console
2. Route protection working (protected pages redirect when logged out)
3. All profile links use `profile.html` (no `/profile/me`)
4. Cart persists across page navigation
5. Role-aware CTA shows correct messaging and links
6. All navigation links work and show active state
7. Cart add functions available on Design, Community, Gallery
8. No broken or malformed links on any page

---

## Next Steps

After verification passes:
1. ✅ All routing standardized
2. ✅ Cart functionality validated
3. ✅ Error logging infrastructure in place
4. 📋 Deploy to production with confidence

For issues, check console output and compare with expected results above.
