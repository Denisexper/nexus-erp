import { Schema, model } from 'mongoose';

const productOfferSchema = new Schema({
    company: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: [true, 'La empresa es obligatoria']
    },
    branch: {
        type: Schema.Types.ObjectId,
        ref: 'Branch',
        required: [true, 'La sucursal es obligatoria']
    },
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: [true, 'El producto es obligatorio']
    },
    discountType: {
        type: String,
        enum: ['percentage', 'fixed'],
        required: [true, 'El tipo de descuento es obligatorio']
    },
    discountValue: {
        type: Number,
        required: [true, 'El valor del descuento es obligatorio'],
        min: [0.01, 'El valor del descuento debe ser mayor a 0']
    },
    startDate: {
        type: Date,
        required: [true, 'La fecha de inicio es obligatoria']
    },
    endDate: {
        type: Date,
        required: [true, 'La fecha de fin es obligatoria']
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

productOfferSchema.index({ company: 1, branch: 1, product: 1, isActive: 1 });

export const ProductOfferModel = model('ProductOffer', productOfferSchema);
