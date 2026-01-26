# Add to Cart: Complete Flow Documentation

## 1. User Interaction Flow

```
Community Page (community.js)
    ↓
User selects size → renderDesignFeed() runs
    ↓
- Calculate basePrice (699)
- Calculate sizeAddon (0 for S/M/L, 100 for XL, 200 for XXL, 300 for XXXL)
- displayPrice = basePrice + sizeAddon
- Display: "₹" + displayPrice
- Store: unitPrice = displayPrice
    ↓
User enters quantity (1-99)
    ↓
User clicks "Add to Cart" button
    ↓
Event listener triggers:
  1. Validate unitPrice is number and > 0
  2. Validate quantity is 1-99
  3. Call: addDesignToCart(designId, designName, designImage, size, quantity, unitPrice)
    ↓
Function executes with schema enforcement:
  1. Validate finalComputedPrice (Layer 2)
  2. Get cart from localStorage "cart" key
  3. Check for existing item (id + size match)
  4. If exists: increment quantity, keep unitPrice same
  5. If new: create item with exact 7-field schema
  6. Save to localStorage
  7. Log verification
    ↓
Alert shows: "Added Qx Title (Size) to cart!"
    ↓
User navigates to Cart Page
    ↓
Cart Page (cart.html):
  1. Load cart from localStorage "cart" key
  2. For each item:
     - Validate unitPrice is number
     - Skip if invalid (log error)
     - Calculate itemTotal = unitPrice × quantity
     - Render item
  3. Calculate cartTotal = sum of all itemTotals
    ↓
User proceeds to Checkout
    ↓
Checkout Page (shop.html):
  1. Load cart from localStorage "cart" key
  2. For each item:
     - Read stored unitPrice (NO calculation)
     - Calculate orderItemTotal = unitPrice × quantity
  3. Calculate orderTotal = sum of all orderItemTotals
  4. User submits form
    ↓
Order saved with stored unitPrice (no price manipulation)
```

## 2. Data Flow: Price Generation & Storage

```
PHASE 1: RENDER (renderDesignFeed)
──────────────────────────────────

For each design:
  design = {
    id: "design_123",
    title: "Midnight Bloom",
    image: "/path/to/image.png",
    creator: "...",
    basePrice: 699      ← Stored in design object
  }
  
  → renderDesignFeed():
      basePrice = 699
      → Add size selector: <select id="size_design_123">
      → Add quantity input: <input type="number" id="qty_design_123" min="1" max="99" value="1">
      → Add "Add to Cart" button


PHASE 2: SIZE SELECTION (Size Change Event)
─────────────────────────────────────────────

Size selector changes → Event listener triggers:
  
  size = getValue() → "M" | "XL" | "XXL"
  basePrice = 699
  sizeAddon = {S: 0, M: 0, L: 0, XL: 100, XXL: 200, XXXL: 300}[size]
  displayPrice = basePrice + sizeAddon
  
  Update display: "₹" + displayPrice
  Store in memory: unitPrice = displayPrice
  
  Example:
    size = "M" → displayPrice = 699 + 0 = 699
    size = "XL" → displayPrice = 699 + 100 = 799
    size = "XXL" → displayPrice = 699 + 200 = 899


PHASE 3: ADD TO CART (Button Click)
────────────────────────────────────

Add to Cart clicked → Event listener:
  
  designId = "design_123"
  designName = "Midnight Bloom"
  designImage = "/path/to/image.png"
  size = getValue() from selector
  quantity = getValue() from input
  unitPrice = stored displayPrice (699 or 799 or 899)
  
  → Validation:
      if (!isNumber(unitPrice) || unitPrice <= 0) {
        alert("Invalid price");
        return;
      }
      
  → Function call:
      addDesignToCart(designId, designName, designImage, size, quantity, unitPrice)


PHASE 4: SCHEMA ENFORCEMENT (addDesignToCart)
──────────────────────────────────────────────

Function receives:
  - designId: "design_123"
  - designTitle: "Midnight Bloom"
  - designImage: "/path/to/image.png"
  - selectedSize: "XL"
  - selectedQuantity: 2
  - finalComputedPrice: 799

Validation:
  ✓ finalComputedPrice !== undefined
  ✓ typeof finalComputedPrice === 'number'
  ✓ !isNaN(finalComputedPrice)
  ✓ finalComputedPrice > 0

Create cart item with EXACT schema:
  cartItem = {
    id: "design_123",              ← From designId
    title: "Midnight Bloom",       ← From designTitle
    image: "/path/to/image.png",   ← From designImage
    size: "XL",                    ← From selectedSize
    quantity: 2,                   ← From selectedQuantity
    unitPrice: 799,                ← From finalComputedPrice (STORED AS NUMBER)
    source: "community"            ← Hardcoded
  }

Get cart from localStorage:
  cart = JSON.parse(localStorage.getItem('cart') || '[]')

Check for existing:
  existing = cart.find(item => item.id === "design_123" && item.size === "XL")
  
  If exists:
    existing.quantity += 2  → quantity becomes (old + 2)
    unitPrice stays same → 799 (NEVER modified)
  
  If new:
    cart.push(cartItem)

Save to localStorage:
  localStorage.setItem('cart', JSON.stringify(cart))
  
  Result in localStorage:
    'cart': '[{"id":"design_123","title":"Midnight Bloom","image":"/path/to/image.png","size":"XL","quantity":2,"unitPrice":799,"source":"community"}]'


PHASE 5: CART DISPLAY (cart.html)
──────────────────────────────────

Load cart:
  cart = JSON.parse(localStorage.getItem('cart') || '[]')
  
  For each item:
    {
      id: "design_123",
      title: "Midnight Bloom",
      image: "/path/to/image.png",
      size: "XL",
      quantity: 2,
      unitPrice: 799,              ← STORED AS NUMBER, NOT RECALCULATED
      source: "community"
    }
  
  Render:
    itemTotal = unitPrice × quantity
              = 799 × 2
              = 1598
  
  Total = sum of all itemTotals


PHASE 6: CHECKOUT (shop.html)
──────────────────────────────

Load cart from localStorage:
  cart = JSON.parse(localStorage.getItem('cart') || '[]')

For each item:
  Read: item.unitPrice = 799  ← Already includes size adjustment
  Calculate: itemTotal = 799 × 2 = 1598
  
  NO calculation like:
    ✗ basePrice + sizeAddon  (WRONG - recalculates)
    ✓ item.unitPrice         (CORRECT - uses stored value)

Form submission saves:
  orderItem = {
    designId: item.id,
    title: item.title,
    size: item.size,
    quantity: item.quantity,
    unitPrice: item.unitPrice,  ← Stored value, no recalculation
    itemTotal: 1598
  }
```

## 3. Key Design Principles

### Principle 1: Price Calculated Once
```
Price calculation happens ONCE when user selects size
Result stored in unitPrice BEFORE adding to cart
Never recalculated after storage
```

### Principle 2: unitPrice is Always a Number
```
✓ CORRECT: unitPrice = 799 (type: "number")
✗ WRONG:   unitPrice = "799" (type: "string")
✗ WRONG:   unitPrice = {base: 699, addon: 100} (type: "object")
✗ WRONG:   unitPrice = undefined (missing)

Storage: localStorage stores JSON, but after parsing:
  typeof item.unitPrice === 'number'  // true
```

### Principle 3: Exact Schema Always
```
Every cart item MUST have exactly these 7 fields:
1. id: string (design ID)
2. title: string (design name, not size)
3. image: string (image path)
4. size: string (S/M/L/XL/XXL/XXXL)
5. quantity: number (user quantity)
6. unitPrice: number (final price)
7. source: string (always "community")

No extras, no missing fields
```

### Principle 4: Quantity-Only Updates
```
If item with same (id, size) already exists:
  ✓ Increment quantity
  ✗ DO NOT modify unitPrice
  ✗ DO NOT modify any other field

Reason: unitPrice was already calculated and stored
Changing it would break price integrity
```

### Principle 5: No Price Recalculation
```
Anywhere price is displayed or used:
  ✓ Read from item.unitPrice
  ✗ Don't calculate from basePrice + sizeAddon again

Pages involved:
  - community.js: Read item.unitPrice in cart checks
  - cart.html: Use item.unitPrice × quantity
  - shop.html: Use item.unitPrice × quantity for total
```

## 4. Validation Stack (Defense in Depth)

```
LAYER 1: Event Listener (Before Function Call)
───────────────────────────────────────────────
Location: renderDesignFeed() size selector + button listeners
Check: typeof unitPrice === 'number' && unitPrice > 0
Action: If invalid → alert() and return (abort)

LAYER 2: Function Parameter Validation
────────────────────────────────────────
Location: Start of addDesignToCart()
Checks:
  1. finalComputedPrice === undefined || null → ABORT
  2. typeof finalComputedPrice !== 'number' → ABORT
  3. isNaN(finalComputedPrice) → ABORT
  4. finalComputedPrice <= 0 → ABORT
Action: Console error + alert to user + return false

LAYER 3: Schema Validation Logging
──────────────────────────────────
Location: After creating cartItem
Output:
  console.log('✅ Added new cart item with schema:', cartItem)
  console.log('   Schema validation:', {
    id: typeof === 'string',
    title: typeof === 'string',
    image: typeof === 'string',
    size: includes in allowed sizes,
    quantity: typeof === 'number' && > 0,
    unitPrice: typeof === 'number',
    source: === "community"
  })
Action: Log for debugging, no abort (item already valid)

LAYER 4: Storage Verification
─────────────────────────────
Location: After saveCart()
Output:
  console.log('✅ Cart saved to localStorage:', {
    storageKey: 'cart',
    itemCount: saved.length,
    lastAddedItem: saved[saved.length - 1],
    fullCart: saved
  })
Action: Verify storage was successful

LAYER 5: Cart Rendering Skip Logic
──────────────────────────────────
Location: cart.html & shop.html renderCart() & renderOrderSummary()
Checks:
  1. if (item.unitPrice === undefined) → skip + log
  2. if (typeof item.unitPrice !== 'number') → skip + log
Action: Don't render invalid items, log for debugging
```

## 5. Testing the Flow

### Test: Add Single Item
```
1. Open community page
2. Select design
3. Select size "M"
4. Check display price = 699
5. Click "Add to Cart"
6. Check alert: "Added 1x Midnight Bloom (M) to cart!"
7. Open DevTools → Application → localStorage
8. Check "cart" value contains:
   {"id":"...", "title":"...", "size":"M", "quantity":1, "unitPrice":699, "source":"community"}
```

### Test: Add Same Item Different Quantity
```
1. Add "Midnight Bloom" (M) with qty=1
2. Go back to community
3. Add "Midnight Bloom" (M) with qty=2
4. Check cart has 1 item with quantity=3 (1+2)
5. Check unitPrice=699 (unchanged)
```

### Test: Add Same Item Different Size
```
1. Add "Midnight Bloom" (M) qty=1
2. Go back
3. Add "Midnight Bloom" (XL) qty=1
4. Check cart has 2 items:
   - {id: "...", size: "M", quantity: 1, unitPrice: 699}
   - {id: "...", size: "XL", quantity: 1, unitPrice: 799}
```

### Test: Price Display in Cart
```
1. Add "Midnight Bloom" (XL) qty=2
2. Go to Cart page
3. Check item shows:
   - Title: "Midnight Bloom"
   - Size: "XL"
   - Price: ₹799
   - Qty: 2
   - Total: ₹1598
```

### Test: Checkout Price
```
1. In Cart, update quantity to 3
2. Click "Proceed to Checkout"
3. Check order summary:
   - Price per unit: ₹799 (read from stored unitPrice, not recalculated)
   - Quantity: 3
   - Item total: ₹2397 (799 × 3)
```

## 6. Common Issues & Solutions

### Issue: "Cart showing ₹0"
**Cause**: unitPrice stored as string "799" instead of number 799
**Solution**: Layer 3 validation in cart.html will skip this item and log error
**Prevention**: Layer 2 validation in addDesignToCart rejects if not number

### Issue: "Price changed after checkout"
**Cause**: Code recalculated price from basePrice + sizeAddon
**Solution**: Use stored item.unitPrice, never recalculate
**Verification**: Check shop.html renderOrderSummary() uses item.unitPrice directly

### Issue: "Quantity not updating correctly"
**Cause**: Creating new item instead of updating existing
**Solution**: Layer 2 in addDesignToCart checks `cart.find(item => item.id === designId && item.size === selectedSize)`
**Check**: Ensure size is part of existing check: `item.size === selectedSize`

### Issue: "Cart showing old items with wrong schema"
**Cause**: Old cart format still in localStorage
**Solution**: Manual fix: Open DevTools → Application → localStorage → Clear "cart" → Reload page
**Prevention**: Layer 3 skip logic in cart.html and shop.html skips invalid items and logs them

### Issue: "Add to Cart fails silently"
**Cause**: Price validation failed, console has error log
**Solution**: Open DevTools Console, look for:
  - "❌ ABORT: finalComputedPrice..." logs
  - Or "Error: Invalid price" alert showed
**Prevention**: Check all 4 validation layers are in place

## 7. Summary Checklist

✅ Event listener validates price before function call
✅ Function signature: (designId, designTitle, designImage, selectedSize, selectedQuantity, finalComputedPrice)
✅ Function validates each parameter upfront
✅ Cart item has exact 7 fields: id, title, image, size, quantity, unitPrice, source
✅ unitPrice stored as number (not string, not object)
✅ Duplicate item check includes both id AND size
✅ Quantity-only updates (unitPrice never changed after first storage)
✅ localStorage key is "cart" (unified across all pages)
✅ Cart page reads from "cart" key and validates unitPrice type
✅ Checkout page reads from "cart" key and uses stored unitPrice (no recalculation)
✅ Invalid items logged with full object and skipped in rendering
✅ Comprehensive logging at each stage (event listener, function, schema validation, storage verification)
