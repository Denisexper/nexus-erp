import 'dotenv/config';
import mongoose from 'mongoose';
import { RoleModel } from '../src/modules/roles/infrastructure/persistence/roleMongooseModel.js';

// Fase 4 de ERS v1.1 (Traslados/Flota): las acciones de autorizar/despachar/
// recibir/discrepancia de un traslado dejan de estar cubiertas por el
// permiso paraguas `inventory.transfer` y pasan a sus propias claves
// granulares. Cualquier rol (no admin, que se resincroniza solo) que ya
// tuviera `inventory.transfer` concedido a mano pierde esas acciones salvo
// que también reciba las claves nuevas — este script corre una sola vez
// para evitar esa regresión sobre roles ya asignados.
const GRANTED_TRANSFER_PERMISSIONS = [
  'inventory.transfer.authorize',
  'inventory.transfer.dispatch',
  'inventory.transfer.receive',
  'inventory.transfer.discrepancy',
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const roles = await RoleModel.find({
    name: { $ne: 'admin' },
    permissions: 'inventory.transfer',
  });

  console.log(`roles con inventory.transfer (no-admin): ${roles.length}`);

  let updated = 0;
  for (const role of roles) {
    const missing = GRANTED_TRANSFER_PERMISSIONS.filter((p) => !role.permissions.includes(p));
    if (missing.length === 0) continue;

    role.permissions.push(...missing);
    await role.save();
    updated += 1;
    console.log(`  - ${role.company} / ${role.name}: +${missing.join(', ')}`);
  }

  console.log(`roles actualizados: ${updated}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
