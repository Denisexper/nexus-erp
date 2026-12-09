import mongoose from 'mongoose';
import { SaleReturnRepository } from '../../domain/SaleReturnRepository.js';
import { SaleReturn } from '../../domain/SaleReturn.js';
import { InvalidSaleReturnIdError } from '../../domain/errors.js';
import { SaleReturnModel } from './saleReturnMongooseModel.js';

const toDomain = (doc) =>
    doc
        ? new SaleReturn({
              id: doc._id.toString(),
              company: doc.company,
              sale: doc.sale,
              saleDetail: doc.saleDetail,
              product: doc.product,
              quantity: doc.quantity,
              lot: doc.lot,
              location: doc.location,
              reason: doc.reason,
              status: doc.status,
              refundAmount: doc.refundAmount,
              approvedBy: doc.approvedBy,
              createdBy: doc.createdBy,
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
          })
        : null;

const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new InvalidSaleReturnIdError();
    }
};

const POPULATE = [
    { path: 'sale', select: 'branch controlNumber documentType' },
    { path: 'product', select: 'name internalCode sku' },
    { path: 'lot', select: 'lotCode' },
    { path: 'location', select: 'code' },
    { path: 'createdBy', select: 'name email' },
    { path: 'approvedBy', select: 'name email' },
];

/**
 * Adaptador concreto del puerto SaleReturnRepository usando Mongoose. Único
 * archivo del módulo que conoce sintaxis de Mongo.
 */
export class MongoSaleReturnRepository extends SaleReturnRepository {
    async findAll({ company, sale, status, page = 1, limit = 10 } = {}) {
        const filter = {};
        if (company) filter.company = company;
        if (sale) filter.sale = sale;
        if (status) filter.status = status;

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            SaleReturnModel.find(filter).populate(POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
            SaleReturnModel.countDocuments(filter),
        ]);

        return { items: docs.map(toDomain), total };
    }

    async findById(id, companyId) {
        assertValidId(id);
        const doc = await SaleReturnModel.findOne({ _id: id, company: companyId }).populate(POPULATE);
        return toDomain(doc);
    }

    async create(saleReturn) {
        const doc = await SaleReturnModel.create({
            company: saleReturn.company,
            sale: saleReturn.sale,
            saleDetail: saleReturn.saleDetail,
            product: saleReturn.product,
            quantity: saleReturn.quantity,
            lot: saleReturn.lot,
            location: saleReturn.location,
            reason: saleReturn.reason,
            refundAmount: saleReturn.refundAmount,
            createdBy: saleReturn.createdBy,
        });
        const populated = await doc.populate(POPULATE);
        return toDomain(populated);
    }

    async updateStatus(id, changes) {
        assertValidId(id);
        const doc = await SaleReturnModel.findByIdAndUpdate(id, changes, { new: true, runValidators: true }).populate(POPULATE);
        return toDomain(doc);
    }

    async sumClaimedQuantityForDetail(saleDetailId) {
        const result = await SaleReturnModel.aggregate([
            { $match: { saleDetail: new mongoose.Types.ObjectId(saleDetailId), status: { $in: ['pending', 'approved'] } } },
            { $group: { _id: null, total: { $sum: '$quantity' } } },
        ]);
        return result[0]?.total || 0;
    }
}
