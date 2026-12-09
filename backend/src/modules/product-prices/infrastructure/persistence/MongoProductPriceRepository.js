import mongoose from 'mongoose';
import { ProductPriceRepository } from '../../domain/ProductPriceRepository.js';
import { ProductPrice } from '../../domain/ProductPrice.js';
import { ProductPriceModel } from './productPriceMongooseModel.js';

const toDomain = (doc) =>
    doc
        ? new ProductPrice({
              id: doc._id.toString(),
              company: doc.company,
              product: doc.product,
              price: doc.price,
              marginPercent: doc.marginPercent,
              validFrom: doc.validFrom,
              validTo: doc.validTo,
              createdAt: doc.createdAt,
          })
        : null;

const POPULATE = [{ path: 'product', select: 'name internalCode sku' }];

/**
 * Adaptador concreto del puerto ProductPriceRepository usando Mongoose.
 * Único archivo del módulo que conoce sintaxis de Mongo.
 */
export class MongoProductPriceRepository extends ProductPriceRepository {
    async findCurrentByProduct(productId, companyId) {
        const doc = await ProductPriceModel.findOne({ product: productId, company: companyId, validTo: null }).populate(POPULATE);
        return toDomain(doc);
    }

    async findCurrentByProducts(productIds, companyId) {
        const docs = await ProductPriceModel.find({ product: { $in: productIds }, company: companyId, validTo: null });
        return docs.map(toDomain);
    }

    async findHistoryByProduct({ product, company, page = 1, limit = 10 } = {}) {
        const filter = { product, company };
        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            ProductPriceModel.find(filter).sort({ validFrom: -1 }).skip(skip).limit(limit),
            ProductPriceModel.countDocuments(filter),
        ]);

        return { items: docs.map(toDomain), total };
    }

    async setPrice({ company, product, price, marginPercent }) {
        const session = await mongoose.startSession();
        let created;
        try {
            await session.withTransaction(async () => {
                const now = new Date();

                await ProductPriceModel.updateOne(
                    { company, product, validTo: null },
                    { $set: { validTo: now } },
                    { session },
                );

                created = await ProductPriceModel.create(
                    [{ company, product, price, marginPercent, validFrom: now, validTo: null }],
                    { session },
                ).then((docs) => docs[0]);
            });
        } finally {
            await session.endSession();
        }

        const populated = await created.populate(POPULATE);
        return toDomain(populated);
    }
}
