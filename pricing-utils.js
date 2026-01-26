/**
 * Shared Pricing Utility Module
 * Centralizes all price calculation logic to ensure consistency across the application.
 * 
 * Single Source of Truth for:
 * - Size modifiers
 * - Price calculations
 * - Price formatting
 */

// Size modifiers (all prices returned as numbers, never strings)
const SIZE_MODIFIERS = {
  'XS': 0,
  'S': 0,
  'M': 0,
  'L': 0,
  'XL': 100,
  'XXL': 200,
  'XXXL': 300
};

/**
 * Calculate unit price for a given base price and size
 * 
 * @param {number} basePrice - Base price (e.g., 699, 899, 1299)
 * @param {string} size - Size code (S, M, L, XL, XXL, XXXL)
 * @returns {number} Final unit price = basePrice + sizeModifier
 * 
 * @throws {Error} If basePrice is not a number or size is invalid
 */
function calculateUnitPrice(basePrice, size) {
  // Validate basePrice
  if (typeof basePrice !== 'number' || basePrice <= 0) {
    throw new Error(`Invalid basePrice: ${basePrice} (must be a positive number)`);
  }

  // Validate size
  if (typeof size !== 'string' || !SIZE_MODIFIERS.hasOwnProperty(size)) {
    throw new Error(`Invalid size: ${size} (allowed: ${Object.keys(SIZE_MODIFIERS).join(', ')})`);
  }

  const sizeModifier = SIZE_MODIFIERS[size];
  const unitPrice = basePrice + sizeModifier;

  // Ensure result is always a number
  if (typeof unitPrice !== 'number' || isNaN(unitPrice)) {
    throw new Error(`Price calculation resulted in invalid value: ${unitPrice}`);
  }

  return unitPrice;
}

/**
 * Get size modifier for a given size
 * 
 * @param {string} size - Size code (S, M, L, XL, XXL, XXXL)
 * @returns {number} Size modifier amount
 * 
 * @throws {Error} If size is invalid
 */
function getSizeModifier(size) {
  if (typeof size !== 'string' || !SIZE_MODIFIERS.hasOwnProperty(size)) {
    throw new Error(`Invalid size: ${size} (allowed: ${Object.keys(SIZE_MODIFIERS).join(', ')})`);
  }
  return SIZE_MODIFIERS[size];
}

/**
 * Format a price as a string for display
 * 
 * @param {number} amount - Price amount (must be a number)
 * @returns {string} Formatted price (e.g., "₹1,299")
 * 
 * @throws {Error} If amount is not a number
 */
function formatPrice(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) {
    throw new Error(`Invalid amount for formatting: ${amount} (must be a number)`);
  }
  return '₹' + amount.toLocaleString('en-IN');
}

/**
 * Parse a price string or number to ensure it's always a number
 * 
 * @param {string|number} price - Price as string or number
 * @returns {number} Price as number
 * 
 * @throws {Error} If price cannot be converted to a valid number
 */
function ensurePriceIsNumber(price) {
  const numPrice = typeof price === 'string' ? parseInt(price, 10) : price;
  
  if (typeof numPrice !== 'number' || isNaN(numPrice) || numPrice <= 0) {
    throw new Error(`Invalid price: ${price} (must be a positive number)`);
  }
  
  return numPrice;
}

/**
 * Get all allowed sizes
 * 
 * @returns {string[]} Array of allowed size codes
 */
function getAllowedSizes() {
  return Object.keys(SIZE_MODIFIERS);
}

/**
 * Validate pricing contract for a cart item
 * 
 * @param {object} item - Cart item with basePrice, unitPrice, size
 * @returns {object} Validation result { isValid: boolean, errors: string[] }
 */
function validatePricingContract(item) {
  const errors = [];

  if (typeof item.basePrice !== 'number' || item.basePrice <= 0) {
    errors.push(`Invalid basePrice: ${item.basePrice}`);
  }

  if (typeof item.unitPrice !== 'number' || item.unitPrice <= 0) {
    errors.push(`Invalid unitPrice: ${item.unitPrice}`);
  }

  if (!item.size || !SIZE_MODIFIERS.hasOwnProperty(item.size)) {
    errors.push(`Invalid size: ${item.size}`);
  }

  if (errors.length === 0) {
    // Verify the relationship: unitPrice should equal basePrice + sizeModifier
    const expectedUnitPrice = item.basePrice + SIZE_MODIFIERS[item.size];
    if (item.unitPrice !== expectedUnitPrice) {
      errors.push(`unitPrice mismatch: expected ${expectedUnitPrice}, got ${item.unitPrice}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors: errors
  };
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calculateUnitPrice,
    getSizeModifier,
    formatPrice,
    ensurePriceIsNumber,
    getAllowedSizes,
    validatePricingContract,
    SIZE_MODIFIERS
  };
}
