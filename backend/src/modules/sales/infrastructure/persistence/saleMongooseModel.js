import { Schema, model } from 'mongoose';

const saleSchema = new Schema({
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
    client: {
        type: Schema.Types.ObjectId,
        ref: 'Client',
        default: null
    },
    documentType: {
        type: String,
        enum: ['factura', 'ccf'],
        required: [true, 'El tipo de documento es obligatorio']
    },
    controlNumber: {
        type: Number,
        default: null
    },
    status: {
        type: String,
        enum: ['quote', 'confirmed', 'delivered', 'cancelled'],
        default: 'quote'
    },
    paymentMethod: {
        type: String,
        enum: ['cash', 'credit_card', 'debit_card', 'transfer'],
        required: [true, 'La forma de pago es obligatoria']
    },
    subtotal: { type: Number, required: true, default: 0 },
    discountTotal: { type: Number, required: true, default: 0 },
    taxTotal: { type: Number, required: true, default: 0 },
    total: { type: Number, required: true, default: 0 },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'userModel',
        required: true
    }
}, {
    timestamps: true
});

// La numeración de control es secuencial por sucursal, nunca se repite
// mientras exista (null para las cotizaciones que nunca se confirmaron).
saleSchema.index(
    { branch: 1, controlNumber: 1 },
    { unique: true, partialFilterExpression: { controlNumber: { $exists: true, $type: 'number' } } },
);
saleSchema.index({ company: 1, branch: 1, status: 1, createdAt: -1 });

export const SaleModel = model('Sale', saleSchema);
