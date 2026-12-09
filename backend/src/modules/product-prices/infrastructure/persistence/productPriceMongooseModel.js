import { Schema, model } from 'mongoose';

const productPriceSchema = new Schema({
    company: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: [true, 'La empresa es obligatoria']
    },
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: [true, 'El producto es obligatorio']
    },
    price: {
        type: Number,
        required: [true, 'El precio es obligatorio'],
        min: [0.01, 'El precio debe ser mayor a 0']
    },
    marginPercent: {
        type: Number
    },
    validFrom: {
        type: Date,
        required: true,
        default: Date.now
    },
    validTo: {
        type: Date,
        default: null
    }
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

// Garantiza que solo exista una fila vigente (validTo: null) por producto y
// empresa a la vez: si dos requests intentaran fijar precio en paralelo, la
// segunda escritura de "abrir fila nueva" chocaría contra este índice en vez
// de dejar dos vigentes al mismo tiempo.
productPriceSchema.index(
    { company: 1, product: 1, validTo: 1 },
    { unique: true, partialFilterExpression: { validTo: null } },
);
productPriceSchema.index({ company: 1, product: 1, validFrom: -1 });

export const ProductPriceModel = model('ProductPrice', productPriceSchema);
