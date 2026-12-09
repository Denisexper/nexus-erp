import { Schema, model } from 'mongoose';

// Contador atómico para el número de control de ventas, uno por sucursal.
// No es un catálogo que se liste ni se edite — solo lo toca
// getNextControlNumber vía $inc.
const saleCounterSchema = new Schema({
    branch: {
        type: Schema.Types.ObjectId,
        ref: 'Branch',
        required: true,
        unique: true
    },
    seq: {
        type: Number,
        required: true,
        default: 0
    }
});

export const SaleCounterModel = model('SaleCounter', saleCounterSchema);
