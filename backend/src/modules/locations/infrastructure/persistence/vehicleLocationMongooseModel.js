import { Schema, model } from 'mongoose';

// ERS v1.1 6.9: una fila por vehículo. `warehouse` es su base operativa,
// no el origen/destino del traslado en curso (eso lo decide cada traslado).
// Se provisiona y se usa recién en la Fase 3 (traslados con doble tramo);
// por ahora existe solo para que InventoryLocation tenga un segundo
// origen posible además de Location.
const vehicleLocationSchema = new Schema({
    vehicle: {
        type: Schema.Types.ObjectId,
        ref: 'Vehicle',
        required: [true, 'El vehículo es obligatorio'],
        unique: true,
    },
    warehouse: {
        type: Schema.Types.ObjectId,
        ref: 'Warehouse',
        default: null,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
}, {
    timestamps: true,
});

export const VehicleLocationModel = model('VehicleLocation', vehicleLocationSchema);
