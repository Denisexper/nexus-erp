import { Schema, model } from 'mongoose';

const clientSchema = new Schema({
    company: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: [true, 'La empresa es obligatoria']
    },
    clientType: {
        type: String,
        enum: ['consumidor_final', 'credito_fiscal'],
        required: [true, 'El tipo de cliente es obligatorio']
    },
    name: {
        type: String,
        trim: true
    },
    businessName: {
        type: String,
        trim: true
    },
    documentType: {
        type: String,
        enum: ['dui', 'nit']
    },
    documentNumber: {
        type: String,
        trim: true
    },
    nrc: {
        type: String,
        trim: true
    },
    economicActivity: {
        type: String,
        trim: true
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Email no válido']
    },
    phone: {
        type: String,
        trim: true
    },
    address: {
        type: String,
        trim: true
    },
    department: {
        type: Schema.Types.ObjectId,
        ref: 'Department'
    },
    municipality: {
        type: Schema.Types.ObjectId,
        ref: 'Municipality'
    },
    district: {
        type: Schema.Types.ObjectId,
        ref: 'District'
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// RN-CLI-003: documentNumber único dentro de la misma empresa cuando existe
// (consumidor final puede quedar sin documento, igual que product.sku). El
// repositorio nunca guarda '' — un documentNumber vacío se omite del todo
// para que el índice parcial no lo cuente como "existe".
clientSchema.index(
    { company: 1, documentNumber: 1 },
    { unique: true, partialFilterExpression: { documentNumber: { $exists: true } } },
);

export const ClientModel = model('Client', clientSchema);
