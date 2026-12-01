import { Schema, model } from 'mongoose';

const inventoryLocationDetailSchema = new Schema({
    inventoryLot: {
        type: Schema.Types.ObjectId,
        ref: 'InventoryLot',
        required: [true, 'El lote es obligatorio'],
    },
    // ERS v1.1 6.9: antes apuntaba directo a Location; ahora a InventoryLocation,
    // que envuelve un Location (storage) o un VehicleLocation (vehículo).
    inventoryLocation: {
        type: Schema.Types.ObjectId,
        ref: 'InventoryLocation',
        required: [true, 'La ubicación es obligatoria'],
    },
    quantity: {
        type: Number,
        default: 0,
        min: 0,
    },
}, {
    timestamps: { createdAt: false, updatedAt: true },
});

// Un único saldo por (lote, ubicación) — ERS 6.9.6.
inventoryLocationDetailSchema.index({ inventoryLot: 1, inventoryLocation: 1 }, { unique: true });
inventoryLocationDetailSchema.index({ inventoryLocation: 1 });

export const InventoryLocationDetailModel = model('InventoryLocationDetail', inventoryLocationDetailSchema);
