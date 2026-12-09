import { Schema, model } from 'mongoose';

const saleReturnSchema = new Schema({
    company: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: [true, 'La empresa es obligatoria']
    },
    sale: {
        type: Schema.Types.ObjectId,
        ref: 'Sale',
        required: [true, 'La venta es obligatoria']
    },
    saleDetail: {
        type: Schema.Types.ObjectId,
        ref: 'SaleDetail',
        required: [true, 'La línea de venta es obligatoria']
    },
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: [true, 'El producto es obligatorio']
    },
    quantity: {
        type: Number,
        required: [true, 'La cantidad es obligatoria'],
        min: [0.01, 'La cantidad debe ser mayor a 0']
    },
    lot: {
        type: Schema.Types.ObjectId,
        ref: 'InventoryLot',
        required: [true, 'El lote al que reingresa es obligatorio']
    },
    location: {
        type: Schema.Types.ObjectId,
        ref: 'Location',
        required: [true, 'La ubicación de reingreso es obligatoria']
    },
    reason: {
        type: String,
        required: [true, 'El motivo de la devolución es obligatorio'],
        trim: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    refundAmount: {
        type: Number,
        required: true
    },
    approvedBy: {
        type: Schema.Types.ObjectId,
        ref: 'userModel',
        default: null
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'userModel',
        required: true
    }
}, {
    timestamps: true
});

saleReturnSchema.index({ company: 1, sale: 1 });
saleReturnSchema.index({ saleDetail: 1, status: 1 });

export const SaleReturnModel = model('SaleReturn', saleReturnSchema);
