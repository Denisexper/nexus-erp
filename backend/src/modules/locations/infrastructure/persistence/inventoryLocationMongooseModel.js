import { Schema, model } from 'mongoose';
import { INVENTORY_LOCATION_TYPES } from '../../domain/InventoryLocation.js';

// ERS v1.1 6.9: envuelve exactamente un origen — storage (Location) o
// vehicle (VehicleLocation). El resto del módulo de inventario referencia
// esta tabla en vez de Location directamente (ver inventory/infrastructure
// /persistence/MongoInventoryRepository.js, que resuelve/crea la fila
// correspondiente a partir del Location id que ya le llega hoy).
const inventoryLocationSchema = new Schema({
    locationType: {
        type: String,
        enum: INVENTORY_LOCATION_TYPES,
        required: [true, 'El tipo de ubicación es obligatorio'],
    },
    // Sin `default: null`: un sparse index en Mongo solo excluye de la
    // unicidad los documentos donde el campo NO EXISTE, no los que lo
    // tienen en null — así que el campo del origen que no aplica debe
    // quedar ausente, nunca en null explícito.
    location: {
        type: Schema.Types.ObjectId,
        ref: 'Location',
    },
    vehicleLocation: {
        type: Schema.Types.ObjectId,
        ref: 'VehicleLocation',
    },
}, {
    timestamps: true,
});

// A lo sumo un wrapper por Location/VehicleLocation (sparse: los documentos
// donde el campo no existe —el otro origen— no cuentan para la unicidad).
inventoryLocationSchema.index({ location: 1 }, { unique: true, sparse: true });
inventoryLocationSchema.index({ vehicleLocation: 1 }, { unique: true, sparse: true });

export const InventoryLocationModel = model('InventoryLocation', inventoryLocationSchema);
