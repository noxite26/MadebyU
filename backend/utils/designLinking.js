const db = require('../config/db');

const COMMUNITY_CATALOG = new Map([
  ['ext_1', { imageUrl: 'GRT-shirt/1.jpg', price: 699, title: 'Community Design 1' }],
  ['ext_2', { imageUrl: 'GRT-shirt/2.png', price: 699, title: 'Community Design 2' }],
  ['ext_3', { imageUrl: 'GRT-shirt/3.png', price: 699, title: 'Community Design 3' }],
  ['ext_4', { imageUrl: 'GRT-shirt/4.png', price: 699, title: 'Community Design 4' }],
  ['ext_5', { imageUrl: 'GRT-shirt/5.png', price: 699, title: 'Community Design 5' }],
  ['ext_6', { imageUrl: 'GRT-shirt/6.png', price: 699, title: 'Community Design 6' }],
  ['ext_7', { imageUrl: 'GRT-shirt/7.png', price: 699, title: 'Community Design 7' }],
  ['ext_8', { imageUrl: 'GRT-shirt/8.png', price: 699, title: 'Community Design 8' }],
  ['ext_9', { imageUrl: 'GRT-shirt/9.jpg', price: 699, title: 'Community Design 9' }],
  ['ext_10', { imageUrl: 'GRT-shirt/10.png', price: 899, title: 'Community Design 10' }],
  ['ext_11', { imageUrl: 'GRT-shirt/11.jpg', price: 899, title: 'Community Design 11' }],
  ['ext_12', { imageUrl: 'GRT-shirt/12.jpg', price: 899, title: 'Community Design 12' }],
  ['ext_13', { imageUrl: 'GRT-shirt/13.jpg', price: 899, title: 'Community Design 13' }],
  ['ext_14', { imageUrl: 'GRT-shirt/14.jpg', price: 899, title: 'Community Design 14' }],
  ['ext_15', { imageUrl: 'GRT-shirt/15.jpg', price: 899, title: 'Community Design 15' }],
  ['ext_16', { imageUrl: 'GRT-shirt/16.jpg', price: 899, title: 'Community Design 16' }],
  ['ext_17', { imageUrl: 'GRT-shirt/17.png', price: 899, title: 'Community Design 17' }],
  ['ext_18', { imageUrl: 'GRT-shirt/18.jpg', price: 899, title: 'Community Design 18' }],
  ['ext_19', { imageUrl: 'GRT-shirt/19.jpg', price: 1299, title: 'Community Design 19' }],
  ['ext_20', { imageUrl: 'GRT-shirt/20.png', price: 1299, title: 'Community Design 20' }],
  ['ext_21', { imageUrl: 'GRT-shirt/21.jpg', price: 1299, title: 'Community Design 21' }],
  ['ext_22', { imageUrl: 'GRT-shirt/22.jpg', price: 1299, title: 'Community Design 22' }],
  ['ext_23', { imageUrl: 'GRT-shirt/23.png', price: 1299, title: 'Community Design 23' }],
  ['ext_24', { imageUrl: 'GRT-shirt/24.png', price: 1299, title: 'Community Design 24' }],
  ['ext_25', { imageUrl: 'GRT-shirt/25.png', price: 1299, title: 'Community Design 25' }],
  ['ext_26', { imageUrl: 'GRT-shirt/26.png', price: 1299, title: 'Community Design 26' }],
  ['ext_27', { imageUrl: 'GRT-shirt/27.png', price: 1299, title: 'Community Design 27' }],
]);

function normalizeOptionalString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeDesignId(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function isCommunityRef(value) {
  const ref = normalizeOptionalString(value);
  return Boolean(ref && ref.startsWith('ext_'));
}

function extractCommunityDesignId(value) {
  const ref = normalizeOptionalString(value);
  if (!ref || !ref.startsWith('ext_')) return null;

  const parsed = Number.parseInt(ref.slice(4), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function getCommunityCatalogEntry(value) {
  const ref = normalizeOptionalString(value);
  return ref ? COMMUNITY_CATALOG.get(ref) || null : null;
}

function getCommunityCatalogReferenceByImage(imageUrl) {
  const normalizedImageUrl = normalizeOptionalString(imageUrl);
  if (!normalizedImageUrl) return null;

  for (const [ref, entry] of COMMUNITY_CATALOG.entries()) {
    if (entry.imageUrl === normalizedImageUrl) {
      return ref;
    }
  }

  return null;
}

async function queryDesignById(executor, designId) {
  const [rows] = await executor.query(
    `SELECT
       d.id,
       d.creator_id,
       d.title,
       d.image_url,
       d.created_at,
       u.username AS creator_username
     FROM designs d
     JOIN users u ON u.id = d.creator_id
     WHERE d.id = ?`,
    [designId]
  );

  return rows[0] || null;
}

async function ensureCommunitySystemUser(executor) {
  const [existingRows] = await executor.query(
    'SELECT id FROM users WHERE username = ? LIMIT 1',
    ['community_system']
  );

  if (existingRows[0]?.id) {
    return existingRows[0].id;
  }

  const [insertResult] = await executor.query(
    `INSERT INTO users (username, email, password, profile_image)
     VALUES (?, ?, ?, ?)`,
    [
      'community_system',
      'system@madebyu.internal',
      '$2b$10$qsN5oLjRDWF5qz2QVL1Zx.Zr8kMtSqBLnD0vJ5L5v5L5v5L5v5L5v',
      'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMmM4ZTkxIiBzdHJva2Utd2lkdGg9IjIiPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSI3MiIgaGVpZ2h0PSI3MiIgcng9IjgiPjwvcmVjdD48L3N2Zz4=',
    ]
  );

  return insertResult.insertId;
}

async function ensureCatalogCommunityDesign(
  executor,
  { guestDesignRef, title, imageUrl, unitPrice }
) {
  const catalogEntry = getCommunityCatalogEntry(guestDesignRef);
  if (!catalogEntry) {
    return null;
  }

  const systemUserId = await ensureCommunitySystemUser(executor);
  const expectedImageUrl = catalogEntry.imageUrl;

  const [existingRows] = await executor.query(
    `SELECT
       d.id,
       d.creator_id,
       d.title,
       d.image_url,
       d.created_at,
       u.username AS creator_username
     FROM designs d
     JOIN users u ON u.id = d.creator_id
     WHERE d.creator_id = ?
       AND d.image_url = ?
     ORDER BY d.id ASC
     LIMIT 1`,
    [systemUserId, expectedImageUrl]
  );

  if (existingRows[0]) {
    return existingRows[0];
  }

  const normalizedTitle = normalizeOptionalString(title);
  const normalizedImageUrl = normalizeOptionalString(imageUrl);
  const numericPrice = Number.parseFloat(unitPrice);

  const [insertResult] = await executor.query(
    `INSERT INTO designs
       (creator_id, title, description, image_url, price, is_public)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      systemUserId,
      normalizedTitle || catalogEntry.title,
      `Built-in community catalog record for ${guestDesignRef}`,
      expectedImageUrl || normalizedImageUrl,
      Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : catalogEntry.price,
      1,
    ]
  );

  return queryDesignById(executor, insertResult.insertId);
}

async function findDesignMatch(executor, { requestUserId, creatorUsername, title, imageUrl }) {
  const [rows] = await executor.query(
    `SELECT
       d.id,
       d.creator_id,
       d.title,
       d.image_url,
       d.created_at,
       u.username AS creator_username
     FROM designs d
     JOIN users u ON u.id = d.creator_id
     WHERE d.creator_id = ?
       AND (? IS NULL OR u.username = ?)
       AND (? IS NULL OR d.title = ?)
     ORDER BY
       CASE WHEN ? IS NOT NULL AND d.image_url = ? THEN 0 ELSE 1 END,
       d.created_at DESC,
       d.id DESC
     LIMIT 1`,
    [
      requestUserId,
      creatorUsername, creatorUsername,
      title, title,
      imageUrl, imageUrl,
    ]
  );

  return rows[0] || null;
}

async function resolveCustomDesignLink(options = {}) {
  const {
    executor = db,
    requestUserId,
    designId,
    guestDesignRef,
    title,
    imageUrl,
  } = options;

  const normalizedDesignId = normalizeDesignId(designId);
  const normalizedGuestRef = normalizeOptionalString(guestDesignRef);
  const normalizedTitle = normalizeOptionalString(title);
  const normalizedImageUrl = normalizeOptionalString(imageUrl);

  if (normalizedDesignId) {
    const design = await queryDesignById(executor, normalizedDesignId);
    if (!design) {
      return { ok: false, reason: 'not_found', message: `Design ${normalizedDesignId} not found in database` };
    }

    if (requestUserId && design.creator_id !== requestUserId) {
      return { ok: false, reason: 'forbidden', message: `Design ${normalizedDesignId} does not belong to this user` };
    }

    return {
      ok: true,
      recovered: false,
      designId: design.id,
      creatorId: design.creator_id,
      creatorUsername: design.creator_username,
      design,
    };
  }

  if (isCommunityRef(normalizedGuestRef)) {
    return { ok: false, reason: 'community_ref', message: 'Community item reference supplied' };
  }

  if (!requestUserId || (!normalizedGuestRef && !normalizedTitle)) {
    return {
      ok: false,
      reason: 'missing_identifier',
      message: 'Custom design is missing a persistent design_id',
    };
  }

  const matchedDesign = await findDesignMatch(executor, {
    requestUserId,
    creatorUsername: normalizedGuestRef,
    title: normalizedTitle,
    imageUrl: normalizedImageUrl,
  });

  if (!matchedDesign) {
    return {
      ok: false,
      reason: 'missing_identifier',
      message: 'Custom design must be saved before it can be added to cart',
    };
  }

  return {
    ok: true,
    recovered: true,
    designId: matchedDesign.id,
    creatorId: matchedDesign.creator_id,
    creatorUsername: matchedDesign.creator_username,
    design: matchedDesign,
  };
}

async function resolveCommunityDesignLink(options = {}) {
  const {
    executor = db,
    designId,
    guestDesignRef,
    title,
    imageUrl,
    unitPrice,
  } = options;

  const normalizedGuestRef = normalizeOptionalString(guestDesignRef);
  // Some legacy rows lost their ext_N reference but retained the catalogue image.
  // Recover the stable reference before attempting any numeric design-id fallback.
  const catalogRef = getCommunityCatalogEntry(normalizedGuestRef)
    ? normalizedGuestRef
    : getCommunityCatalogReferenceByImage(imageUrl);
  const catalogDesign = await ensureCatalogCommunityDesign(executor, {
    guestDesignRef: catalogRef,
    title,
    imageUrl,
    unitPrice,
  });

  if (catalogDesign) {
    return {
      ok: true,
      designId: catalogDesign.id,
      guestDesignRef: catalogRef,
      design: catalogDesign,
    };
  }

  const parsedFromRef = extractCommunityDesignId(guestDesignRef);
  const normalizedDesignId = normalizeDesignId(designId) || parsedFromRef;

  if (!normalizedDesignId) {
    return {
      ok: false,
      reason: 'missing_identifier',
      message: 'Community design is missing a persistent design_id',
    };
  }

  const design = await queryDesignById(executor, normalizedDesignId);
  if (!design) {
    return {
      ok: false,
      reason: 'not_found',
      message: `Community design ${normalizedDesignId} not found in database`,
    };
  }

  return {
    ok: true,
    designId: design.id,
    guestDesignRef: normalizedGuestRef || `ext_${design.id}`,
    design,
  };
}

module.exports = {
  extractCommunityDesignId,
  getCommunityCatalogReferenceByImage,
  isCommunityRef,
  normalizeDesignId,
  normalizeOptionalString,
  resolveCommunityDesignLink,
  resolveCustomDesignLink,
};
