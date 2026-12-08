require('dotenv').config();

const db = require('../config/db');
const {
  isCommunityRef,
  resolveCommunityDesignLink,
} = require('../utils/designLinking');

function isCommunityItem(item) {
  return item.source_type === 'community' || isCommunityRef(item.guest_design_ref);
}

async function repairTable(connection, tableName, idColumn) {
  const [rows] = await connection.query(
    `SELECT * FROM ${tableName} WHERE design_id IS NULL`
  );

  let repaired = 0;
  const unresolved = [];

  for (const row of rows) {
    if (!isCommunityItem(row)) continue;

    const resolved = await resolveCommunityDesignLink({
      executor: connection,
      designId: row.design_id,
      guestDesignRef: row.guest_design_ref,
      title: row.title,
      imageUrl: row.image_url,
      unitPrice: row.unit_price,
    });

    if (!resolved.ok) {
      unresolved.push({ id: row[idColumn], title: row.title, reason: resolved.reason });
      continue;
    }

    await connection.query(
      `UPDATE ${tableName}
       SET design_id = ?, guest_design_ref = ?, source_type = 'community'
       WHERE ${idColumn} = ?`,
      [resolved.designId, resolved.guestDesignRef, row[idColumn]]
    );
    repaired += 1;
  }

  return { repaired, unresolved };
}

async function main() {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    const cart = await repairTable(connection, 'cart', 'id');
    const orderItems = await repairTable(connection, 'order_items', 'id');
    await connection.commit();

    const result = { cart, orderItems };
    console.log(JSON.stringify(result, null, 2));

    if (cart.unresolved.length || orderItems.unresolved.length) {
      process.exitCode = 1;
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await db.end();
  }
}

main().catch((error) => {
  console.error('[repairCommunityDesignLinks] failed:', error.message);
  process.exit(1);
});
