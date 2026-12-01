import 'dotenv/config';
import mongoose from 'mongoose';
import { InventoryLocationDetailModel } from '../src/modules/inventory/infrastructure/persistence/inventoryLocationDetailMongooseModel.js';
import { InventoryMovementModel } from '../src/modules/inventory/infrastructure/persistence/inventoryMovementMongooseModel.js';
import { InventoryLocationModel } from '../src/modules/locations/infrastructure/persistence/inventoryLocationMongooseModel.js';

// Fase 2 de ERS v1.1 (Traslados/Flota): inventory_location_details e
// inventory_movements dejaron de apuntar a Location directo y pasan a
// apuntar a InventoryLocation (envuelve Location o VehicleLocation). Este
// script corre una sola vez: para cada Location ya referenciada por algún
// documento existente, crea (o reutiliza) su InventoryLocation tipo
// 'storage', y mueve el valor del campo viejo `location` al nuevo
// `inventoryLocation` en los dos modelos.
async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const detailsCollection = InventoryLocationDetailModel.collection;
  const movementsCollection = InventoryMovementModel.collection;

  const [detailLocationIds, movementLocationIds] = await Promise.all([
    detailsCollection.distinct('location', { location: { $exists: true } }),
    movementsCollection.distinct('location', { location: { $exists: true } }),
  ]);

  const allLocationIds = [
    ...new Map([...detailLocationIds, ...movementLocationIds].map((id) => [id.toString(), id])).values(),
  ];

  console.log(`locations referenciadas: ${allLocationIds.length}`);

  const locationToInventoryLocation = new Map();
  for (const locationId of allLocationIds) {
    const wrapper = await InventoryLocationModel.findOneAndUpdate(
      { location: locationId },
      { $setOnInsert: { locationType: 'storage', location: locationId } },
      { upsert: true, new: true },
    );
    locationToInventoryLocation.set(locationId.toString(), wrapper._id);
  }

  console.log(`InventoryLocation (storage) listas: ${locationToInventoryLocation.size}`);

  const detailOps = allLocationIds.map((locationId) => ({
    updateMany: {
      filter: { location: locationId },
      update: {
        $set: { inventoryLocation: locationToInventoryLocation.get(locationId.toString()) },
        $unset: { location: '' },
      },
    },
  }));

  const movementOps = allLocationIds.map((locationId) => ({
    updateMany: {
      filter: { location: locationId },
      update: {
        $set: { inventoryLocation: locationToInventoryLocation.get(locationId.toString()) },
        $unset: { location: '' },
      },
    },
  }));

  const detailsResult = detailOps.length ? await detailsCollection.bulkWrite(detailOps) : { modifiedCount: 0 };
  const movementsResult = movementOps.length ? await movementsCollection.bulkWrite(movementOps) : { modifiedCount: 0 };

  console.log(`inventory_location_details migrados: ${detailsResult.modifiedCount}`);
  console.log(`inventory_movements migrados: ${movementsResult.modifiedCount}`);

  const remainingDetails = await detailsCollection.countDocuments({ location: { $exists: true } });
  const remainingMovements = await movementsCollection.countDocuments({ location: { $exists: true } });
  console.log(`inventory_location_details con 'location' viejo restante: ${remainingDetails}`);
  console.log(`inventory_movements con 'location' viejo restante: ${remainingMovements}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
