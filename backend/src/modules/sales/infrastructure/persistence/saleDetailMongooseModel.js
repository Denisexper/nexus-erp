import { Schema, model } from 'mongoose';

const saleDetailSchema = new Schema({
    sale: {
        type: Schema.Types.ObjectId,
        ref: 'Sale',
        required: [true, 'La venta es obligatoria']
    },
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: [true, 'El producto es obligatorio']
    },
    saleUnit: {
        type: Schema.Types.ObjectId,
        ref: 'Unit',
        default: null
    },
    quantity: {
        type: Number,
        required: [true, 'La cantidad es obligatoria'],
        min: [0.01, 'La cantidad debe ser mayor a 0']
    },
    unitPrice: {
        type: Number,
        required: [true, 'El precio unitario es obligatorio']
    },
    offer: {
        type: Schema.Types.ObjectId,
        ref: 'ProductOffer',
        default: null
    },
    discountType: {
        type: String,
        enum: ['percentage', 'fixed'],
        default: null
    },
    discountValue: {
        type: Number,
        default: null
    },
    lineTotal: {
        type: Number,
        required: true
    }
}, {
    timestamps: true
});

saleDetailSchema.index({ sale: 1 });

export const SaleDetailModel = model('SaleDetail', saleDetailSchema);
