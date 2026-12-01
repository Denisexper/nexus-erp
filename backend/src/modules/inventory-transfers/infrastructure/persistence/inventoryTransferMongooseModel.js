import { Schema, model } from 'mongoose';
import { INVENTORY_TRANSFER_STATUSES } from '../../domain/InventoryTransfer.js';

const inventoryTransferSchema = new Schema({
    company: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: [true, 'La empresa es obligatoria'],
    },
    transferCode: {
        type: String,
        required: [true, 'El código de traslado es obligatorio'],
        trim: true,
    },
    sourceWarehouse: {
        type: Schema.Types.ObjectId,
        ref: 'Warehouse',
        required: [true, 'El almacén de origen es obligatorio'],
    },
    destinationWarehouse: {
        type: Schema.Types.ObjectId,
        ref: 'Warehouse',
        required: [true, 'El almacén de destino es obligatorio'],
    },
    // ERS v1.1: se asignan al despachar (dispatchTransfer), no al crear —
    // por eso no son `required` a nivel de schema. driverEmployee no tiene
    // por qué ser el empleado responsable del vehículo (Vehicle.employee);
    // puede conducirlo cualquier otro empleado para ESTE traslado.
    vehicle: {
        type: Schema.Types.ObjectId,
        ref: 'Vehicle',
        default: null,
    },
    driverEmployee: {
        type: Schema.Types.ObjectId,
        ref: 'Employee',
        default: null,
    },
    transferDate: {
        type: Date,
        required: true,
        default: Date.now,
    },
    authorizedAt: {
        type: Date,
    },
    dispatchedAt: {
        type: Date,
    },
    receivedAt: {
        type: Date,
    },
    // Fijado solo al resolver una discrepancia con 'write_off' — ver nota
    // en el dominio (InventoryTransfer.js).
    discrepancyResolvedAt: {
        type: Date,
    },
    status: {
        type: String,
        enum: INVENTORY_TRANSFER_STATUSES,
        default: 'draft',
    },
    user: {
        type: Schema.Types.ObjectId,
        ref: 'userModel',
        required: [true, 'El usuario es obligatorio'],
    },
    notes: {
        type: String,
        trim: true,
    },
}, {
    timestamps: { createdAt: true, updatedAt: false },
});

inventoryTransferSchema.index({ company: 1, transferCode: 1 }, { unique: true });
inventoryTransferSchema.index({ company: 1, status: 1 });

export const InventoryTransferModel = model('InventoryTransfer', inventoryTransferSchema);
