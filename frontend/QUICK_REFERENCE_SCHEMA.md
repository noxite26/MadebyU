# Quick Reference: Add to Cart Schema

## Cart Item Structure (EXACT)

```javascript
{
  id: "design_001",                    // string: Design ID
  title: "Midnight Bloom",             // string: Design name (NOT size)
  image: "/img/design.png",            // string: Image path
  size: "XL",                          // string: S|M|L|XL|XXL|XXXL
  quantity: 1,                         // number: User quantity (1-99)
  unitPrice: 799,                      // number: Final computed price
  source: "community"                  // string: Always "community"
}
```

## Function Signature

```javascript
function addDesignToCart(
  designId,              // string: Design ID
  designTitle,           // string: Design name
  designImage,           // string: Image path
  selectedSize,          // string: Selected size
  selectedQuantity,      // number: Selected quantity
  finalComputedPrice     // number: Computed price (with size adjustment)
)
```

## Event Listener Call

```javascript
// In renderDesignFeed(), when "Add to Cart" clicked:
addDesignToCart(designId, designName, designImage, size, quantity, unitPrice);
```

## Validation Layers

| Layer | Location | Check | Action on Fail |
|-------|----------|-------|----------------|
| 1 | Event listener | `typeof unitPrice === 'number' && unitPrice > 0` | alert + return |
| 2 | Function start | `finalComputedPrice` defined, is number, > 0 | alert + return false |
| 3 | After create | Log each field type | No abort |
| 4 | After save | Log lastAddedItem | Verify only |

## localStorage Key

```
localStorage.getItem('cart')  // Get
localStorage.setItem('cart', JSON.stringify(cart))  // Set
```

Returns: Array of cart items with exact schema

## Abort Conditions

| Condition | Message |
|-----------|---------|
| Missing price | "Error: Unable to add to cart. Price is missing." |
| Price is string | "Error: Unable to add to cart. Invalid price." |
| Price is NaN | "Error: Unable to add to cart. Invalid price." |
| Price ≤ 0 | "Error: Unable to add to cart. Invalid price." |

## Success Cases

| Case | Result |
|------|--------|
| New item | Add to cart, schema validation logged |
| Duplicate (same id + size) | Increment quantity only, unitPrice unchanged |
| Different size (same id) | Add as separate item |

## Logging Output

### Successful Add
```
✅ Added new cart item with schema: {id, title, image, size, quantity, unitPrice, source}
   Schema validation: {id: true, title: true, image: true, size: true, quantity: true, unitPrice: true, source: true}
✅ Cart saved to localStorage: {storageKey: 'cart', itemCount: N, lastAddedItem: {...}, fullCart: [...]}
```

### Failed Add
```
❌ ABORT: finalComputedPrice is [reason]
[Alert shown to user]
```

## Key Principles

1. **Price Calculated Once**: unitPrice computed at size selection, stored before add
2. **Never Recalculate**: Cart/Checkout read stored unitPrice, never recalculate
3. **Always Number**: unitPrice typeof always 'number', never string/object/undefined
4. **Exact Schema**: All 7 fields always present, no extras, no missing
5. **Quantity-Only Updates**: Duplicate items update quantity only, unitPrice immutable
6. **Unified Storage**: All pages use localStorage key "cart"

## Price Calculation (for reference)

```javascript
basePrice = 699

sizeAddon = {
  'S': 0,
  'M': 0,
  'L': 0,
  'XL': 100,
  'XXL': 200,
  'XXXL': 300
}

finalComputedPrice = basePrice + sizeAddon[size]
```

Examples:
- Size M: 699 + 0 = 699
- Size XL: 699 + 100 = 799
- Size XXL: 699 + 200 = 899

## Common Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| Cart shows ₹0 | unitPrice stored as string | Layer 3 validation rejects (check console) |
| Price changes in checkout | Recalculation bug | Use item.unitPrice directly (no math) |
| Quantity not combining | Missing size check in duplicate find | Check uses both id AND size |
| Silent failure | unitPrice validation failed | Check console for ❌ ABORT logs |

## Testing

```javascript
// Test: Check localStorage
JSON.parse(localStorage.getItem('cart'))

// Test: Check item schema
const cart = JSON.parse(localStorage.getItem('cart'));
console.log(cart[0]);
// Should show: {id, title, image, size, quantity, unitPrice, source}

// Test: Check unitPrice type
typeof cart[0].unitPrice  // Should be "number"

// Test: Check schema validation
// Open DevTools → Community page → Add item → Console shows validation logs
```

## Files Involved

- **community.js**: Lines 44-115 (function), Line 1554 (event listener call)
- **cart.html**: Renders with unitPrice validation
- **shop.html**: Reads with stored unitPrice (no recalculation)

---

**PHASE 9: ADD TO CART SCHEMA ENFORCEMENT** ✅ COMPLETE
