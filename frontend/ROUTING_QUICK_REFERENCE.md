# MadebyU Routing & Cart Verification - Quick Reference Card

## 🚀 Quick Start (Automated Testing)

### Run Complete Verification
Open browser console (F12) on **ANY PAGE** and paste:

```javascript
window.__TestMatrix.runFullTest()
```

**Expected Result:**
- ✅ 6-8 tests pass
- ❌ 0 failures
- Results logged in console + stored in `window.__RoutingTestResults`

---

## 📋 Quick Checks (Individual Tests)

### Check if User is Logged In
```javascript
window.__TestMatrix.quickCheck.userStatus()
// Output: 👤 User: John Doe (john@example.com)
```

### Check Cart Status
```javascript
window.__TestMatrix.quickCheck.cartStatus()
// Output: 🛒 Cart: 2 items [...]
```

### Check Profile Links
```javascript
window.__TestMatrix.quickCheck.linkStatus()
// Output: 🔗 Total links: 42
//         - profile.html links: 2
//         - /profile/me links (old): 0
```

---

## 🧪 Page-by-Page Testing

### Test 1: Login & Authentication
1. Go to index.html
2. Click "Login"
3. Enter email & login
4. Should see "My Profile" button in nav ✅

### Test 2: Profile Routing (Creator)
1. **If you have designs** (creator):
   - Go to community.html
   - Bottom CTA should say "Your Creative Hub" + "View My Account"
   - Click → routes to profile.html ✅

### Test 3: Profile Routing (Non-Creator)
1. **If you have NO designs** (new user):
   - Go to community.html  
   - Bottom CTA should say "Ready to Create?" + "Start Creating"
   - Click → routes to design.html ✅

### Test 4: Cart Add Flow
1. Go to design.html
2. Create/select a design
3. Select size
4. Click "Add to Cart"
5. Check console: `window.__TestMatrix.quickCheck.cartStatus()`
6. Should show 1+ items ✅

### Test 5: Cart Persistence
1. Add item to cart on design.html
2. Navigate to community.html
3. Navigate to gallery.html
4. Go to cart.html
5. Item still there ✅

---

## 🐛 Debugging Commands

### View Current User
```javascript
JSON.parse(localStorage.getItem('mby_user'))
```

### View Shopping Cart
```javascript
JSON.parse(localStorage.getItem('mby_cart'))
```

### Check If User is Creator
```javascript
const user = JSON.parse(localStorage.getItem('mby_user'));
const userId = 'u_' + btoa(user.email).replace(/=+$/, '').slice(0, 8);
const designs = JSON.parse(localStorage.getItem(`mby_designs${userId}`) || '[]');
console.log('Is creator:', designs.length > 0, 'Designs:', designs.length);
```

### Find All Profile Links
```javascript
document.querySelectorAll('a[href="profile.html"]')
  .forEach((a, i) => console.log(i+1, a.outerHTML.substring(0, 100)));
```

### Find Old Profile Links (Should Find 0)
```javascript
document.querySelectorAll('a[href*="/profile/me"]').length
// Output: 0 (this is good!)
```

### Run Individual Tests
```javascript
window.__TestMatrix.testRouteProtection()
window.__TestMatrix.testCartStructure()
window.__TestMatrix.testCartAddFunctions()
window.__TestMatrix.testProfileRouting()
window.__TestMatrix.testLinkValidation()
window.__TestMatrix.testNavigationState()
window.__TestMatrix.testCartPersistence()
window.__TestMatrix.testRoleAwareCTA()
```

---

## ✅ Success Criteria Checklist

- [ ] Run `window.__TestMatrix.runFullTest()` - all pass
- [ ] No JavaScript errors in console
- [ ] Profile links use `profile.html` (not `/profile/me`)
- [ ] Cart items persist when navigating between pages
- [ ] Creator sees "View My Account" CTA
- [ ] Non-creator sees "Start Creating" CTA
- [ ] Navigation shows active state correctly
- [ ] Can add items from Design, Community, Gallery pages

---

## 🔗 Important Links

- **Test Matrix**: `/routing-test-matrix.js` (on all 5 pages)
- **Verification Checklist**: `/ROUTING_VERIFICATION_CHECKLIST.md`
- **Completion Summary**: `/ROUTING_VERIFICATION_COMPLETION.md`
- **Profile Updates**: `/PROFILE_ROUTING_UPDATE.md`

---

## 📊 Verification Status

| Component | Status | Pages |
|-----------|--------|-------|
| Route Protection | ✅ | All 8 protected pages |
| Profile Links | ✅ | Standardized to `profile.html` |
| Cart Structure | ✅ | Validates JSON format |
| Role-Aware CTA | ✅ | Community page |
| Navigation State | ✅ | All pages show active |
| Error Logging | ✅ | Full console API |

---

## 🚨 Common Issues & Fixes

### Issue: Tests Show "Cart: Empty"
**Solution**: Add an item to cart first
```javascript
// Add sample item:
const cart = [{designId: 'd_test', size: 'M', quantity: 1, name: 'Test'}];
localStorage.setItem('mby_cart', JSON.stringify(cart));
```

### Issue: Profile Link Not Found
**Solution**: Search for old format links that might still exist
```javascript
document.querySelectorAll('a[href*="profile"]')
  .forEach(a => console.log(a.getAttribute('href')));
```

### Issue: Role-Aware CTA Shows Wrong Message
**Solution**: Clear localStorage and re-add designs if needed
```javascript
// Check your design count:
const user = JSON.parse(localStorage.getItem('mby_user'));
const userId = 'u_' + btoa(user.email).replace(/=+$/, '').slice(0, 8);
JSON.parse(localStorage.getItem(`mby_designs${userId}`) || '[]').length
```

### Issue: Tests Failing with Errors
**Solution**: Check console output and run individual test:
```javascript
// Identify which test fails, then run it:
window.__TestMatrix.testCartStructure()
// Read console output for details
```

---

## 📞 For More Help

1. **Check Console**: Open F12 → Console tab
2. **Run Full Test**: `window.__TestMatrix.runFullTest()`
3. **Read Results**: Check console output for specific failures
4. **Review Checklist**: [ROUTING_VERIFICATION_CHECKLIST.md](ROUTING_VERIFICATION_CHECKLIST.md)
5. **Debug Specific Function**: Run individual test function
6. **View Raw Data**: Use localStorage debug commands above

---

## Pages with Routing Tests Enabled

✅ community.html - Marketplace page  
✅ design.html - Design creator page  
✅ profile.html - User profile page  
✅ gallery.html - Inspiration gallery page  
✅ cart.html - Shopping cart page  

Load ANY of these pages and run: `window.__TestMatrix.runFullTest()`

---

**Last Updated**: 2024  
**Version**: 1.0 - Complete Routing Verification Infrastructure  
**Status**: Ready for Testing ✅
