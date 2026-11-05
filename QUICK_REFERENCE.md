# Quick Reference: Public Posting System

## Key Changes at a Glance

### New Button Labels

- **Design Page:** "Save Publicly" → "Post Publicly"
- **Profile Page:** NEW "Post Publicly" button on each design card

### New Database Columns

- `community_posts.design_id` - Links to designs.id

### New API Endpoints

- `POST /api/community/posts` - Create post
- `GET /api/community/posts` - List all posts
- `GET /api/community/posts/:id` - Get single post
- `GET /api/community/check-posted/:design_id` - Check if posted

### Data Flow

```
Design Page User Action
    ↓
User clicks "Post Publicly"
    ↓
Design saved to MySQL (designs table)
    ↓
Community post created (community_posts table)
    ↓
Success message shown
    ↓
Community page reloaded → shows post from database
```

```
Profile Page User Action
    ↓
User clicks "Post Publicly" on design
    ↓
API call to POST /api/community/posts
    ↓
Backend checks:
  - Design exists? ✓
  - User owns design? ✓
  - Not already posted? ✓
    ↓
Community post created
    ↓
Button changes to "Posted" (disabled)
    ↓
User sees confirmation
```

## Testing Workflow

### Test 1: Design Page Posting

```
1. Go to design.html
2. Create a design (add colors, text, etc.)
3. Click "Post Publicly"
4. See success message
5. Go to community.html
6. Refresh page
7. Verify design appears in feed
8. Check creator name matches your username
```

### Test 2: Profile Page Posting

```
1. Go to profile.html (My Designs tab)
2. See existing designs
3. Click "Post Publicly" on a design
4. Confirm in dialog
5. Button changes to "Posted"
6. Cannot click again
7. Go to community.html
8. Verify design in feed
```

### Test 3: Duplicate Prevention

```
1. Try to "Post Publicly" same design again
2. See error: "Already posted to community"
3. Button stays disabled
4. Try from different location (Design vs Profile)
5. Same error appears
```

### Test 4: Database Verification

```sql
-- Check all posts
SELECT cp.id, cp.content, cp.user_id, cp.design_id,
       u.username, cp.created_at
FROM community_posts cp
JOIN users u ON cp.user_id = u.id
ORDER BY cp.created_at DESC;

-- Check post by design
SELECT * FROM community_posts WHERE design_id = 5;

-- Check posts by user
SELECT * FROM community_posts WHERE user_id = 2;
```

## Common Issues & Fixes

### Issue: "Button not changing to Posted"

- **Cause:** Page not refreshed, button state lost
- **Fix:** Refresh page to see state from database

### Issue: "Community page shows no posts"

- **Cause:** Backend not running or API endpoint failing
- **Fix:**
  1. Check backend: `http://localhost:5001/api/health`
  2. Check console for CORS errors
  3. Verify database has community_posts table

### Issue: "Post created but not showing on Community page"

- **Cause:** Community page cached, needs refresh
- **Fix:** Hard refresh: `CTRL+SHIFT+R` (Win) or `CMD+SHIFT+R` (Mac)

### Issue: "Image not showing on community posts"

- **Cause:** Base64 image too large or corrupted
- **Fix:** Check `designs.image_url` in MySQL, verify it's valid base64

### Issue: "Cannot post design (unauthorized)"

- **Cause:** JWT token expired or not sent
- **Fix:** Log out and log in again to get fresh token

## URL References

- Design Page: `http://localhost:5000/design.html`
- Profile Page: `http://localhost:5000/profile.html`
- Community Page: `http://localhost:5000/community.html`
- API Health: `http://localhost:5001/api/health`
- Community Posts API: `http://localhost:5001/api/community/posts`

## Browser Console Commands

```javascript
// Check if user logged in
console.log(JSON.parse(localStorage.getItem("mby_user")));

// Check token
console.log(localStorage.getItem("token"));

// Check current designs
console.log(JSON.parse(localStorage.getItem("mby_db_designs")));

// Fetch community posts manually
fetch("http://localhost:5001/api/community/posts")
  .then((r) => r.json())
  .then((d) => console.table(d));

// Check if design posted
fetch("http://localhost:5001/api/community/check-posted/5", {
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
})
  .then((r) => r.json())
  .then((d) => console.log(d));
```

## File Checklist

### Backend Files

- [ ] `/backend/controllers/communityController.js` - Exists and has 4 functions
- [ ] `/backend/routes/communityRoutes.js` - Exists and has 4 routes
- [ ] `/backend/server.js` - Has community routes registered

### Frontend Files

- [ ] `/frontend/design.html` - Button says "Post Publicly", has postDesignPublicly()
- [ ] `/frontend/profile.js` - Has postDesignFromProfile() function
- [ ] `/frontend/community.js` - Has loadCommunityPosts() and uses API

### Database Files

- [ ] `/database/schema.sql` - community_posts has design_id column
- [ ] `/database/migrate_community_posts_add_design_id.sql` - Migration script exists

### Documentation Files

- [ ] `/PUBLIC_POSTING_IMPLEMENTATION.md` - Full guide
- [ ] `/MODIFIED_FILES.md` - File list
- [ ] `/QUICK_REFERENCE.md` - This file

## Performance Notes

- Community page loads posts on every page load (not cached)
- Base64 images stored in MEDIUMTEXT can be large (~100KB+ per image)
- Community posts query JOINs with users and designs tables
- Consider adding pagination if feed gets very large (100+ posts)

## Security Checklist

- [ ] Only logged-in users can create posts (authMiddleware)
- [ ] Users can only post their own designs (creator_id check)
- [ ] No SQL injection (parameterized queries)
- [ ] CORS properly configured
- [ ] JWT validation on protected endpoints
- [ ] Users cannot delete others' posts

## Next Steps

1. Deploy to development environment
2. Run full testing workflow
3. Verify all API endpoints working
4. Check database for correct data
5. Get user feedback
6. Deploy to production
7. Monitor performance
8. Create user documentation

## Rollback Command

If immediate rollback needed:

```bash
# Restore schema
mysql -u root -p madebyu < backup/schema_before_changes.sql

# Remove new files from backend
rm backend/controllers/communityController.js
rm backend/routes/communityRoutes.js

# Revert code changes
git checkout frontend/design.html
git checkout frontend/profile.js
git checkout frontend/community.js
git checkout backend/server.js
```

## Support Resources

- Full Implementation Guide: See `PUBLIC_POSTING_IMPLEMENTATION.md`
- Modified Files List: See `MODIFIED_FILES.md`
- API Documentation: See implementation guide → API Reference section
- Database Changes: See implementation guide → Database Changes section
