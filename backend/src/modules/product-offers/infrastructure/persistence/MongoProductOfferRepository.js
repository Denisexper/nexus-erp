import mongoose from 'mongoose';
import { ProductOfferRepository } from '../../domain/ProductOfferRepository.js';
import { ProductOffer } from '../../domain/ProductOffer.js';
import { InvalidProductOfferIdError } from '../../domain/errors.js';
import { ProductOfferModel } from './productOfferMongooseModel.js';

const toDomain = (doc) =>
    doc
        ? new ProductOffer({
              id: doc._id.toString(),
              company: doc.company,
              branch: doc.branch,
              product: doc.product,
              discountType: doc.discountType,
              discountValue: doc.discountValue,
              startDate: doc.startDate,
              endDate: doc.endDate,
              isActive: doc.isActive,
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
          })
        : null;

const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new InvalidProductOfferIdError();
    }
};

const POPULATE = [
    { path: 'branch', select: 'name' },
    { path: 'product', select: 'name internalCode sku' },
];

/**
 * Adaptador concreto del puerto ProductOfferRepository usando Mongoose.
 * Único archivo del módulo que conoce sintaxis de Mongo.
 */
export class MongoProductOfferRepository extends ProductOfferRepository {
    async findAll({ company, branch, product, isActive, page = 1, limit = 10 } = {}) {
        const filter = {};

        if (company) filter.company = company;
        if (branch) filter.branch = branch;
        if (product) filter.product = product;

        if (isActive !== undefined && isActive !== '') {
            filter.isActive = isActive === true || isActive === 'true';
        }

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            ProductOfferModel.find(filter).populate(POPULATE).sort({ startDate: -1 }).skip(skip).limit(limit),
            ProductOfferModel.countDocuments(filter),
        ]);

        return { items: docs.map(toDomain), total };
    }

    async findById(id, companyId) {
        assertValidId(id);
        const doc = await ProductOfferModel.findOne({ _id: id, company: companyId }).populate(POPULATE);
        return toDomain(doc);
    }

    async findActiveForProduct(productId, branchId, companyId, atDate = new Date()) {
        const doc = await ProductOfferModel.findOne({
            product: productId,
            branch: branchId,
            company: companyId,
            isActive: true,
            startDate: { $lte: atDate },
            endDate: { $gte: atDate },
        });
        return toDomain(doc);
    }

    async create(offer) {
        const doc = await ProductOfferModel.create({
            company: offer.company,
            branch: offer.branch,
            product: offer.product,
            discountType: offer.discountType,
            discountValue: offer.discountValue,
            startDate: offer.startDate,
            endDate: offer.endDate,
        });
        const populated = await doc.populate(POPULATE);
        return toDomain(populated);
    }

    async update(id, changes) {
        assertValidId(id);
        const doc = await ProductOfferModel.findByIdAndUpdate(id, changes, {
            new: true,
            runValidators: true,
        }).populate(POPULATE);
        return toDomain(doc);
    }
}
