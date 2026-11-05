# Community Item `design_id` Flow - Detailed Technical Reference

## Complete System Flow

### ✅ FIXED FLOW: Community Item → Cart → Checkout

```
┌─────────────────────────────────────────────────────────────────────────┐
│ FRONTEND (community.html)                                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  renderDesignFeed()                                                     │
│  ├─ Loads designs array (ext_1 to ext_27)                             │
│  ├─ Each has:                                                           │
│  │  ├─ id: "ext_1"           (community reference)                    │
│  │  ├─ design_id: 1          (database ID)                            │
│  │  ├─ title: "Midnight Bloom"                                        │
│  │  ├─ basePrice: 699                                                 │
│  │  └─ img: "GRT-shirt/1.jpg"                                         │
│  │                                                                       │
│  └─ Button click handler (async):                                      │
│     └─ AWAIT addDesignToCart({...})                                   │
│        │                                                                 │
│        └─ Returns: { success: true/false, error?: string }            │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ POST /api/cart
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ CARTYNC.JS (cartSync.js)                                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  CartSync.addItem({                                                     │
│    design_id: 1              ◄─────── KEY FIELD                       │
│    guest_design_ref: "ext_1"                                           │
│    source_type: "community"                                             │
│    title: "Midnight Bloom"                                              │
│    image_url: "GRT-shirt/1.jpg"                                        │
│    size: "M"                                                            │
│    quantity: 1                                                          │
│    unit_price: 699                                                      │
│  })                                                                      │
│                                                                         │
│  ├─ Check if item already in cart (by design_id + size)               │
│  │  ├─ YES: Increment quantity, POST to MySQL                         │
│  │  └─ NO: Create new item with _tempId marker                        │
│  │                                                                       │
│  └─ POST request body:                                                  │
│     {                                                                    │
│       design_id: 1,           ◄─────── Sent to backend                 │
│       guest_design_ref: "ext_1",                                       │
│       source_type: "community",                                         │
│       title: "Midnight Bloom",                                          │
│       image_url: "...",                                                 │
│       size: "M",                                                        │
│       quantity: 1,                                                      │
│       unit_price: 699                                                   │
│     }                                                                    │
│                                                                         │
│  Result handling:                                                       │
│  ├─ SUCCESS: Remove _tempId, syncFromDB()                             │
│  ├─ NETWORK ERROR: Promote to unsynced offline item                   │
│  └─ SERVER ERROR: Remove ghost item, return error                     │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ POST /api/cart
                              │ Content-Type: application/json
                              │ Authorization: Bearer <token>
                              │ Body: { design_id: 1, guest_design_ref: "ext_1", ... }
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ BACKEND (cartController.js)                                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  const addCartItem = async (req, res) => {                             │
│    const { design_id: rawDesignId = null, ... } = req.body;           │
│    const user_id = req.user.id;                                       │
│                                                                         │
│    ┌─────────────────────────────────────────────────────┐             │
│    │ STEP 1: Determine source type                       │             │
│    │ if (isCommunityRef(guest_design_ref)) {             │             │
│    │   source_type = 'community'                         │             │
│    │ } else {                                             │             │
│    │   source_type = 'custom'                            │             │
│    │ }                                                    │             │
│    └─────────────────────────────────────────────────────┘             │
│                              │                                          │
│                              ▼ (If source_type === 'community')       │
│    ┌─────────────────────────────────────────────────────┐             │
│    │ STEP 2: RESOLVE Community Design                    │             │
│    │ const resolved = await resolveCommunityDesignLink({│             │
│    │   designId: 1,              ◄─ From request body  │             │
│    │   guestDesignRef: "ext_1"                          │             │
│    │ })                                                   │             │
│    │                                                      │             │
│    │ resolveCommunityDesignLink():                       │             │
│    │ 1. Parse design ID (1 or from ext_1)              │             │
│    │ 2. Query: SELECT * FROM designs WHERE id = 1      │             │
│    │                                                      │             │
│    │ ✅ If found:                                         │             │
│    │    return {                                          │             │
│    │      ok: true,                                       │             │
│    │      designId: 1,                                    │             │
│    │      guestDesignRef: "ext_1",                       │             │
│    │      design: { ... }                                │             │
│    │    }                                                 │             │
│    │                                                      │             │
│    │ ❌ If NOT found:                                     │             │
│    │    return {                                          │             │
│    │      ok: false,                                      │             │
│    │      reason: 'not_found',                           │             │
│    │      message: 'Community design 1 not found...'    │             │
│    │    }                                                 │             │
│    │    → Send 404 response to frontend                 │             │
│    │    → Frontend receives error, shows to user        │             │
│    └─────────────────────────────────────────────────────┘             │
│                              │ (If ok === true)                        │
│                              ▼                                          │
│    ┌─────────────────────────────────────────────────────┐             │
│    │ STEP 3: Check for existing cart item               │             │
│    │ SELECT * FROM cart                                  │             │
│    │ WHERE user_id = 2                                   │             │
│    │   AND design_id = 1       ◄─────── By design_id   │             │
│    │   AND size = 'M'                                    │             │
│    │                                                      │             │
│    │ ✅ If exists: UPDATE cart SET quantity = qty + 1  │             │
│    │ ❌ If not: INSERT INTO cart (...)                  │             │
│    └─────────────────────────────────────────────────────┘             │
│                              │                                          │
│                              ▼                                          │
│    ┌─────────────────────────────────────────────────────┐             │
│    │ STEP 4: Insert into cart                           │             │
│    │ INSERT INTO cart (                                  │             │
│    │   user_id,       /* 2 */                            │             │
│    │   design_id,     /* 1 ◄─ KEY! */                   │             │
│    │   guest_design_ref, /* "ext_1" */                  │             │
│    │   source_type,   /* "community" */                 │             │
│    │   title,         /* "Midnight Bloom" */            │             │
│    │   image_url,     /* "..." */                        │             │
│    │   size,          /* "M" */                          │             │
│    │   quantity,      /* 1 */                            │             │
│    │   unit_price     /* 699 */                          │             │
│    │ ) VALUES (...)                                       │             │
│    │                                                      │             │
│    │ Result:                                              │             │
│    │ ┌────────────────────────────────────────────────┐  │             │
│    │ │ cart table row (id=5)                          │  │             │
│    │ ├────────────────────────────────────────────────┤  │             │
│    │ │ id: 5          (auto-increment)                │  │             │
│    │ │ user_id: 2                                     │  │             │
│    │ │ design_id: 1      ◄─────── NOT NULL! ✅       │  │             │
│    │ │ guest_design_ref: "ext_1"                      │  │             │
│    │ │ source_type: "community"                       │  │             │
│    │ │ title: "Midnight Bloom"                        │  │             │
│    │ │ image_url: "GRT-shirt/1.jpg"                   │  │             │
│    │ │ size: "M"                                      │  │             │
│    │ │ quantity: 1                                    │  │             │
│    │ │ unit_price: 699                                │  │             │
│    │ └────────────────────────────────────────────────┘  │             │
│    └─────────────────────────────────────────────────────┘             │
│                              │                                          │
│                              ▼                                          │
│    ┌─────────────────────────────────────────────────────┐             │
│    │ STEP 5: Send response to frontend                  │             │
│    │ res.status(201).json({                              │             │
│    │   message: "Item added to cart",                    │             │
│    │   item: {                                           │             │
│    │     id: 5,                                          │             │
│    │     user_id: 2,                                     │             │
│    │     design_id: 1,      ◄─────── Sent back        │             │
│    │     guest_design_ref: "ext_1",                      │             │
│    │     source_type: "community",                       │             │
│    │     title: "Midnight Bloom",                        │             │
│    │     ...                                             │             │
│    │   }                                                  │             │
│    │ })                                                   │             │
│    └─────────────────────────────────────────────────────┘             │
│                                                                         │
│  }                                                                       │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTP 201 Response
                              │ { success: true, item: { design_id: 1, ... } }
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ CARTYNC.JS (cartSync.js) - Sync Back                                    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  .then(result) => {                                                     │
│    if (result.ok) {                                                     │
│      _removeByTempId(tempId);  // Remove optimistic item               │
│      syncFromDB();              // Fetch from MySQL                     │
│      return { success: true };                                          │
│    }                                                                     │
│  }                                                                       │
│                                                                         │
│  syncFromDB():                                                           │
│  1. GET /api/cart                                                       │
│  2. Receive from DB:                                                    │
│     [                                                                    │
│       {                                                                  │
│         id: 5,                                                           │
│         user_id: 2,                                                      │
│         design_id: 1,         ◄─────── From database ✅               │
│         guest_design_ref: "ext_1",                                     │
│         source_type: "community",                                       │
│         ...                                                              │
│       }                                                                  │
│     ]                                                                    │
│  3. Store in localStorage:                                              │
│     {                                                                    │
│       dbCartId: 5,                                                       │
│       design_id: 1,           ◄─────── Synced ✅                       │
│       guest_design_ref: "ext_1",                                       │
│       source_type: "community",                                         │
│       ...                                                                │
│     }                                                                    │
│  4. updateNavCounter() → badge shows 1 item                            │
│                                                                         │
│  Return: { success: true }                                              │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ Return to button handler
                              │ result.success === true
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ FRONTEND (community.js) - Button Handler Continuation                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  const result = await addDesignToCart({...});                          │
│                                                                         │
│  if (result && result.success) {                                        │
│    alert(`✅ Added 1x Midnight Bloom (M) to cart!`);                   │
│  } else {                                                                │
│    alert(`❌ Failed: ${result.error}`);                                 │
│  }                                                                       │
│                                                                         │
│  Cart count updates: "Cart (1)" appears in nav                         │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ CART PAGE (cart.js)                                                     │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  getCartItems():                                                        │
│  SELECT id, design_id, guest_design_ref, source_type, ...              │
│  FROM cart                                                               │
│  WHERE user_id = 2                                                      │
│                                                                         │
│  Display:                                                                │
│  ┌──────────────────────────────────────────────────────┐               │
│  │ Midnight Bloom (Community)        ₹699              │               │
│  │ Size: M  |  Qty: 1  |  design_id: 1  ✅            │               │
│  │ Remove  |  Update                                    │               │
│  └──────────────────────────────────────────────────────┘               │
│                                                                         │
│  User can now proceed to checkout                                       │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              │ User clicks Checkout
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ CHECKOUT (orders.js / orderController.js)                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  CartSync.checkout():                                                   │
│  1. Read cart from localStorage                                         │
│  2. POST /api/orders with cart items:                                  │
│     {                                                                    │
│       items: [                                                           │
│         {                                                                │
│           design_id: 1,           ◄─────── Passed to order            │
│           guest_design_ref: "ext_1",                                   │
│           source_type: "community",                                     │
│           title: "Midnight Bloom",                                      │
│           size: "M",                                                    │
│           quantity: 1,                                                  │
│           unit_price: 699                                               │
│         }                                                                │
│       ]                                                                  │
│     }                                                                    │
│                                                                         │
│  Backend orderController:                                               │
│  1. CREATE order record                                                 │
│  2. For each cart item:                                                 │
│     INSERT INTO order_items (                                           │
│       order_id,                                                          │
│       design_id: 1,              ◄─────── Preserved ✅                 │
│       guest_design_ref: "ext_1",                                        │
│       source_type: "community",                                         │
│       title, image_url, size, quantity, unit_price                     │
│     )                                                                    │
│  3. DELETE FROM cart WHERE id IN (...)                                 │
│  4. Return order confirmation                                           │
│                                                                         │
│  Result: order_items record with:                                       │
│  ┌──────────────────────────────────────────────────────┐               │
│  │ order_items table row                                │               │
│  ├──────────────────────────────────────────────────────┤               │
│  │ id: 1          (auto-increment)                      │               │
│  │ order_id: 1                                          │               │
│  │ design_id: 1      ◄─────── PRESERVED! ✅            │               │
│  │ guest_design_ref: "ext_1"                            │               │
│  │ source_type: "community"                             │               │
│  │ title: "Midnight Bloom"                              │               │
│  │ image_url: "GRT-shirt/1.jpg"                         │               │
│  │ size: "M"                                            │               │
│  │ quantity: 1                                          │               │
│  │ unit_price: 699                                      │               │
│  └──────────────────────────────────────────────────────┘               │
│                                                                         │
│  User redirected to Orders page                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

## Error Handling Flow

```
❌ WHAT HAPPENS IF DESIGN NOT FOUND IN DATABASE:

┌─────────────────────────────────────────────────────────────────┐
│ User clicks Add to Cart (design_id = 999, not in database)     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ CartSync.addItem()                                              │
│ - Creates _tempId item in localStorage (optimistic)             │
│ - Shows item count immediately (1 item)                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ POST /api/cart { design_id: 999, ... }                          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Backend: resolveCommunityDesignLink()                           │
│ Query: SELECT * FROM designs WHERE id = 999                    │
│ Result: 0 rows                                                   │
│ → Return { ok: false, reason: 'not_found', message: '...' }   │
│ → HTTP 404 Response                                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ CartSync.addItem() receives error                               │
│ Calls _removeByTempId(tempId)                                   │
│ - Removes ghost item from localStorage                           │
│ - Cart count returns to 0                                        │
│ - Return { success: false, error: 'Community design 999...' }  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Button handler receives result                                   │
│ if (result.success === false) {                                 │
│   alert(`❌ Failed: ${result.error}`);                          │
│ }                                                                 │
│                                                                   │
│ User sees:                                                        │
│ "❌ Failed: Community design 999 not found in database"         │
└─────────────────────────────────────────────────────────────────┘
```

## Database Relationships

```
┌─────────────────────────────────────────────────────────────────┐
│ users table                                                      │
├─────────────────────────────────────────────────────────────────┤
│ id=1: alice (regular user)                                       │
│ id=2: bob (regular user)                                         │
│ id=-1: community_system (SYSTEM USER)                           │
└─────────────────────────────────────────────────────────────────┘
             │
             │ creator_id (FK)
             ▼
┌─────────────────────────────────────────────────────────────────┐
│ designs table                                                    │
├─────────────────────────────────────────────────────────────────┤
│ id=1, creator_id=-1, title="Midnight Bloom", price=699          │
│ id=2, creator_id=-1, title="Urban Pulse", price=699             │
│ ...                                                               │
│ id=27, creator_id=-1, title="Cosmic Drift", price=1299          │
│ (Other designs by regular users)                                 │
└─────────────────────────────────────────────────────────────────┘
             │
             │ design_id (FK)
             ▼
┌─────────────────────────────────────────────────────────────────┐
│ cart table                                                       │
├─────────────────────────────────────────────────────────────────┤
│ id=5, user_id=2, design_id=1, guest_design_ref="ext_1",        │
│       source_type="community", title="...", size="M", qty=1     │
│                                                                   │
│ id=6, user_id=2, design_id=NULL, guest_design_ref="bob",        │
│       source_type="custom", title="...", size="L", qty=2        │
└─────────────────────────────────────────────────────────────────┘
             │
             │ (on checkout)
             ▼
┌─────────────────────────────────────────────────────────────────┐
│ orders table                                                     │
├─────────────────────────────────────────────────────────────────┤
│ id=1, user_id=2, total_price=2096, status="pending"             │
└─────────────────────────────────────────────────────────────────┘
             │
             │ order_id (FK)
             ▼
┌─────────────────────────────────────────────────────────────────┐
│ order_items table                                                │
├─────────────────────────────────────────────────────────────────┤
│ id=1, order_id=1, design_id=1, guest_design_ref="ext_1",       │
│       source_type="community", title="...", size="M", qty=1,   │
│       unit_price=699                                             │
│                                                                   │
│ id=2, order_id=1, design_id=NULL, guest_design_ref="bob",      │
│       source_type="custom", title="...", size="L", qty=2,      │
│       unit_price=699                                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## Summary

- ✅ **Community designs stored in database** with IDs 1-27
- ✅ **Backend validates designs exist** before allowing cart add
- ✅ **design_id flows through entire chain:** frontend → cart → checkout → order_items
- ✅ **guest_design_ref preserved** as metadata (ext_1, ext_2, etc. for community)
- ✅ **Custom items unaffected** (continue storing username in guest_design_ref)
- ✅ **Error messages clear** when something fails
