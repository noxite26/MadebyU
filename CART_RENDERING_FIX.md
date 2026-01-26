# Cart Rendering Fix - Using Stored unitPrice

## Summary
Updated cart.html rendering logic to:
- Use stored `unitPrice` directly (no recalculation)
- Add defensive fallback if unitPrice is missing
- Display prices consistently with community feed

## Changes Made

### File: cart.html (lines 178-231)

#### 1. Removed Strict Rejection of Missing unitPrice
**Before:**
```javascript
if (item.unitPrice === undefined) {
  console.error('❌ SKIPPED: Item missing unitPrice field:', item);
  skippedItems.push({ index, reason: 'missing unitPrice', item });
  return '';
}
```

**After:** Added defensive calculation instead:
```javascript
// Defensive check: If unitPrice missing, calculate it once
let unitPrice = item.unitPrice;
if (unitPrice === undefined) {
  console.warn('⚠️  DEFENSIVE: unitPrice missing, calculating from basePrice + size modifier', {...});
  
  if (typeof calculateUnitPrice === 'function') {
    unitPrice = calculateUnitPrice(item.basePrice, item.size || 'M');
  } else {
    // Fallback if pricing-utils.js not loaded
    const sizeModifierMap = { 'XL': 100, 'XXL': 200, 'XXXL': 300 };
    const modifier = sizeModifierMap[item.size] || 0;
    unitPrice = item.basePrice + modifier;
  }
  
  // Save corrected item back to cart
  item.unitPrice = unitPrice;
  saveCart(cart);
}
```

#### 2. Price Display
- **Unit Price:** `formatPrice(unitPrice)` ✓
- **Item Total:** `formatPrice(itemTotal)` where `itemTotal = unitPrice * quantity` ✓
- **Cart Total:** `formatPrice(total)` ✓

#### 3. Cart Item Schema Expected
```javascript
{
  basePrice,      // Required: base price for this design
  unitPrice,      // Calculated: basePrice + size modifier (defensive fallback available)
  size,           // Required: S, M, L, XL, XXL, XXXL, XXXL
  quantity,       // Required: number of this item
  title,          // Required: display name
  image,          // Optional: image URL
  designId,       // Required: unique design ID
  source          // Optional: 'Community' or 'Custom'
}
```

## Behavior

### No Missing unitPrice
- Item.unitPrice exists and is a number → use it directly
- Display price: `formatPrice(unitPrice)`
- Total: `unitPrice × quantity`

### Missing unitPrice (Defensive)
1. Detect: `if (unitPrice === undefined)`
2. Calculate: `calculateUnitPrice(basePrice, size)` or fallback formula
3. Store: Save corrected item back to cart
4. Display: Use calculated unitPrice
5. Log: Console shows defensive calculation used

### Result
- ✅ Community price === Cart price (same formula)
- ✅ Cart items always visible (defensive fallback prevents skipping)
- ✅ Checkout totals consistent (trusted unitPrice)
- ✅ No recalculation (uses stored value)

## Console Output Examples

**Normal rendering:**
```
✅ Rendering cart item (pricing contract enforced): {
  displayName: "Modern Art",
  basePrice: 899,
  unitPrice: 1099,
  quantity: 2,
  itemTotal: 2198,
  itemCalculation: "1099 × 2 = 2198"
}
```

**Defensive calculation (if unitPrice missing):**
```
⚠️  DEFENSIVE: unitPrice missing, calculating from basePrice + size modifier {
  designId: "ext_5",
  basePrice: 699,
  size: "XL"
}
✅ Calculated unitPrice using calculateUnitPrice(): {
  basePrice: 699,
  size: "XL",
  unitPrice: 799
}
```

## Files Modified
- [cart.html](cart.html#L178-L231)

## Related Files (Already Correct)
- [pricing-utils.js](pricing-utils.js) - calculateUnitPrice function
- [community.js](community.js#L1545-L1559) - Price source
- [shop.html](shop.html) - Checkout (uses formatPrice)

## Testing Checklist
- [ ] Add item from community to cart
- [ ] Verify unit price displays correctly
- [ ] Verify total = unitPrice × quantity
- [ ] Change quantity, verify new total
- [ ] Remove item, verify total updates
- [ ] Check console for pricing logs
- [ ] Verify prices match community display
