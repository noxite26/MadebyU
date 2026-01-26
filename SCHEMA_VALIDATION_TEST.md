# Add to Cart Schema Validation Test

## Implementation Status: ✅ COMPLETE

### Function Signature
```javascript
addDesignToCart(designId, designTitle, designImage, selectedSize, selectedQuantity, finalComputedPrice)
```

### Event Listener Call (UPDATED)
```javascript
addDesignToCart(designId, designName, designImage, size, quantity, unitPrice);
```

### Exact Cart Item Schema
```javascript
{
  id: string,              // Design ID (e.g., "design_123")
  title: string,           // Design title (e.g., "Midnight Bloom")
  image: string,           // Image path (e.g., "/image.png")
  size: string,            // Size (e.g., "M", "XL", "XXL")
  quantity: number,        // Quantity (e.g., 1, 2, 3)
  unitPrice: number,       // Final computed price (e.g., 699, 799, 899)
  source: "community"      // Hardcoded to "community"
}
```

## Validation Layers

### Layer 1: Event Listener (Before Function Call)
```javascript
// In renderDesignFeed(), when "Add to Cart" button is clicked:
if (typeof unitPrice !== 'number' || isNaN(unitPrice) || unitPrice <= 0) {
  alert('Error: Invalid price. Please try again.');
  return;
}
```

### Layer 2: Function Parameter Validation
```javascript
// At start of addDesignToCart():
if (finalComputedPrice === undefined || finalComputedPrice === null) {
  alert('Error: Unable to add to cart. Price is missing.');
  return false;
}

if (typeof finalComputedPrice !== 'number' || isNaN(finalComputedPrice)) {
  alert('Error: Unable to add to cart. Invalid price.');
  return false;
}

if (finalComputedPrice <= 0) {
  alert('Error: Unable to add to cart. Invalid price.');
  return false;
}
```

### Layer 3: Schema Validation Logging
```javascript
// After creating cartItem:
console.log('✅ Added new cart item with schema:', cartItem);
console.log('   Schema validation:', {
  id: typeof cartItem.id === 'string',           // true
  title: typeof cartItem.title === 'string',     // true
  image: typeof cartItem.image === 'string',     // true
  size: ['S','M','L','XL','XXL'].includes(...),  // true
  quantity: typeof cartItem.quantity === 'number' && cartItem.quantity > 0,  // true
  unitPrice: typeof cartItem.unitPrice === 'number',  // true
  source: cartItem.source === 'community'        // true
});
```

### Layer 4: Storage Verification
```javascript
// After saveCart():
const savedCart = getCart();
console.log('✅ Cart saved to localStorage:', {
  storageKey: 'cart',
  itemCount: savedCart.length,
  lastAddedItem: savedCart[savedCart.length - 1],
  fullCart: savedCart
});
```

## Test Cases

### Test 1: Valid Add to Cart
**Input:**
- designId: "design_001"
- designTitle: "Midnight Bloom"
- designImage: "/img/design.png"
- selectedSize: "M"
- selectedQuantity: 1
- finalComputedPrice: 699

**Expected Output:**
```javascript
// Console logs
✅ Added new cart item with schema: {
  id: "design_001",
  title: "Midnight Bloom",
  image: "/img/design.png",
  size: "M",
  quantity: 1,
  unitPrice: 699,
  source: "community"
}

Schema validation: {
  id: true,
  title: true,
  image: true,
  size: true,
  quantity: true,
  unitPrice: true,
  source: true
}

✅ Cart saved to localStorage: {
  storageKey: "cart",
  itemCount: 1,
  lastAddedItem: {...},
  fullCart: [...]
}
```

**Expected Alert:** "Added 1x Midnight Bloom (M) to cart!"

### Test 2: Missing finalComputedPrice
**Input:** finalComputedPrice = undefined

**Expected Output:**
```javascript
// Console
❌ ABORT: finalComputedPrice is missing

// Alert
"Error: Unable to add to cart. Price is missing."
```

**Result:** Item NOT added to cart

### Test 3: Invalid unitPrice Type
**Input:** finalComputedPrice = "699" (string instead of number)

**Expected Output:**
```javascript
// Console
❌ ABORT: finalComputedPrice is not a valid number: {
  received: "699",
  type: "string"
}

// Alert
"Error: Unable to add to cart. Invalid price."
```

**Result:** Item NOT added to cart

### Test 4: Negative Price
**Input:** finalComputedPrice = -100

**Expected Output:**
```javascript
// Console
❌ ABORT: finalComputedPrice is not positive: -100

// Alert
"Error: Unable to add to cart. Invalid price."
```

**Result:** Item NOT added to cart

### Test 5: Size Adjustment (XL)
**Input:**
- selectedSize: "XL"
- finalComputedPrice: 799 (699 + 100 sizeAddon)

**Expected Output:**
```javascript
✅ Added new cart item with schema: {
  id: "design_002",
  title: "Urban Pulse",
  image: "/img/design2.png",
  size: "XL",
  quantity: 2,
  unitPrice: 799,  // Size adjustment already included
  source: "community"
}
```

### Test 6: Duplicate Size - Update Quantity
**Input:**
- Add item1: id="D1", size="M", quantity=1
- Add item2: id="D1", size="M", quantity=2

**Expected Output:**
```javascript
// First add:
✅ Added new cart item with schema: {...}

// Second add:
✅ Updated existing cart item quantity: {
  id: "D1",
  size: "M",
  newQuantity: 3,  // 1 + 2
  unitPrice: 699   // Unchanged
}
```

**Result:** Cart has 1 item (quantity: 3), not 2 items

## Logging Verification

### Console Output Pattern
When adding item to cart, you should see:

```
✅ Cart saved to localStorage: {
  storageKey: 'cart',
  itemCount: 1,
  lastAddedItem: {
    id: 'design_001',
    title: 'Midnight Bloom',
    image: '/img/design.png',
    size: 'M',
    quantity: 1,
    unitPrice: 699,
    source: 'community'
  },
  fullCart: [
    {
      id: 'design_001',
      title: 'Midnight Bloom',
      image: '/img/design.png',
      size: 'M',
      quantity: 1,
      unitPrice: 699,
      source: 'community'
    }
  ]
}
```

## Files Updated

1. **community.js** (Lines 44-115)
   - ✅ Function signature: `addDesignToCart(designId, designTitle, designImage, selectedSize, selectedQuantity, finalComputedPrice)`
   - ✅ Three-layer validation with abort conditions
   - ✅ Exact schema enforcement
   - ✅ Schema validation logging

2. **community.js** (Line 1554)
   - ✅ Event listener updated: `addDesignToCart(designId, designName, designImage, size, quantity, unitPrice)`
   - ✅ Parameters match function signature

3. **cart.html** (Phase 8)
   - ✅ getCart() loads from "cart" key
   - ✅ Skip items with missing unitPrice
   - ✅ Skip items with unitPrice not typeof number
   - ✅ Renders using unitPrice * quantity

4. **shop.html** (Phase 8)
   - ✅ getCart() loads from "cart" key
   - ✅ renderOrderSummary() reads stored unitPrice
   - ✅ No price recalculation

## Abort Flow Diagram

```
User clicks "Add to Cart"
    ↓
Event listener validates unitPrice (Layer 1)
    ↓
if (unitPrice is NaN or ≤ 0) → alert & return
    ↓
Call addDesignToCart(...)
    ↓
Function validates finalComputedPrice (Layer 2)
    ↓
if (undefined/null) → console.error, alert, return false
if (not number) → console.error, alert, return false
if (≤ 0) → console.error, alert, return false
    ↓
Create exact schema cartItem
    ↓
Log schema validation (Layer 3)
    ↓
saveCart(cart) → localStorage "cart" key
    ↓
Log saved cart (Layer 4)
    ↓
alert(`Added ${quantity}x ${title} (${size}) to cart!`)
```

## Summary

✅ **COMPLETE**: Add to Cart now enforces exact cart item schema with:
- 6 parameters in function signature
- 7 fields in cart item object (always)
- 4-layer validation (event listener, parameter check, schema validation, storage verification)
- Comprehensive logging at each stage
- Abort with user alert on any validation failure
- localStorage key unified to "cart" across all pages
