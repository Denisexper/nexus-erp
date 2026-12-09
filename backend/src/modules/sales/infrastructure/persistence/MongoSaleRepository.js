import mongoose from 'mongoose';
import { SaleRepository } from '../../domain/SaleRepository.js';
import { Sale } from '../../domain/Sale.js';
import { SaleDetail } from '../../domain/SaleDetail.js';
import { InvalidSaleIdError } from '../../domain/errors.js';
import { SaleModel } from './saleMongooseModel.js';
import { SaleDetailModel } from './saleDetailMongooseModel.js';
import { SaleCounterModel } from './saleCounterMongooseModel.js';

const toDetailDomain = (doc) =>
    doc
        ? new SaleDetail({
              id: doc._id.toString(),
              sale: doc.sale,
              product: doc.product,
              saleUnit: doc.saleUnit,
              quantity: doc.quantity,
              unitPrice: doc.unitPrice,
              offer: doc.offer,
              discountType: doc.discountType,
              discountValue: doc.discountValue,
              lineTotal: doc.lineTotal,
          })
        : null;

const toDomain = (doc, detailDocs = null) =>
    doc
        ? new Sale({
              id: doc._id.toString(),
              company: doc.company,
              branch: doc.branch,
              client: doc.client,
              documentType: doc.documentType,
              controlNumber: doc.controlNumber,
              status: doc.status,
              paymentMethod: doc.paymentMethod,
              subtotal: doc.subtotal,
              discountTotal: doc.discountTotal,
              taxTotal: doc.taxTotal,
              total: doc.total,
              createdBy: doc.createdBy,
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
              details: detailDocs ? detailDocs.map(toDetailDomain) : undefined,
          })
        : null;

const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new InvalidSaleIdError();
    }
};

const SALE_POPULATE = [
    { path: 'branch', select: 'name' },
    {
        path: 'client',
        select: 'name businessName clientType documentType documentNumber nrc economicActivity department municipality district address',
        populate: [
            { path: 'department', select: 'name' },
            { path: 'municipality', select: 'name' },
            { path: 'district', select: 'name' },
        ],
    },
    { path: 'createdBy', select: 'name email' },
];

const DETAIL_POPULATE = [
    { path: 'product', select: 'name internalCode sku' },
    { path: 'saleUnit', select: 'name abbreviation' },
];

/**
 * Adaptador concreto del puerto SaleRepository usando Mongoose. Único
 * archivo del módulo que conoce sintaxis de Mongo.
 */
export class MongoSaleRepository extends SaleRepository {
    async findAll({ company, branch, client, status, page = 1, limit = 10 } = {}) {
        const filter = {};
        if (company) filter.company = company;
        if (branch) filter.branch = branch;
        if (client) filter.client = client;
        if (status) filter.status = status;

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            SaleModel.find(filter).populate(SALE_POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
            SaleModel.countDocuments(filter),
        ]);

        return { items: docs.map((d) => toDomain(d)), total };
    }

    async findById(id, companyId) {
        assertValidId(id);
        const doc = await SaleModel.findOne({ _id: id, company: companyId }).populate(SALE_POPULATE);
        if (!doc) return null;

        const detailDocs = await SaleDetailModel.find({ sale: id }).populate(DETAIL_POPULATE);
        return toDomain(doc, detailDocs);
    }

    async create(sale, lines) {
        const session = await mongoose.startSession();
        let saleDoc;
        let detailDocs;
        try {
            await session.withTransaction(async () => {
                [saleDoc] = await SaleModel.create(
                    [{
                        company: sale.company,
                        branch: sale.branch,
                        client: sale.client,
                        documentType: sale.documentType,
                        status: 'quote',
                        paymentMethod: sale.paymentMethod,
                        subtotal: sale.subtotal,
                        discountTotal: sale.discountTotal,
                        taxTotal: sale.taxTotal,
                        total: sale.total,
                        createdBy: sale.createdBy,
                    }],
                    { session },
                );

                detailDocs = await SaleDetailModel.create(
                    lines.map((line) => ({ ...line, sale: saleDoc._id })),
                    { session },
                );
            });
        } finally {
            await session.endSession();
        }

        const populatedSale = await saleDoc.populate(SALE_POPULATE);
        const populatedDetails = await SaleDetailModel.populate(detailDocs, DETAIL_POPULATE);
        return toDomain(populatedSale, populatedDetails);
    }

    async updateQuote(id, changes, lines) {
        assertValidId(id);
        const session = await mongoose.startSession();
        let saleDoc;
        let detailDocs;
        try {
            await session.withTransaction(async () => {
                saleDoc = await SaleModel.findByIdAndUpdate(id, changes, { new: true, runValidators: true, session });

                await SaleDetailModel.deleteMany({ sale: id }, { session });
                detailDocs = await SaleDetailModel.create(
                    lines.map((line) => ({ ...line, sale: id })),
                    { session },
                );
            });
        } finally {
            await session.endSession();
        }

        const populatedSale = await saleDoc.populate(SALE_POPULATE);
        const populatedDetails = await SaleDetailModel.populate(detailDocs, DETAIL_POPULATE);
        return toDomain(populatedSale, populatedDetails);
    }

    async updateStatus(id, changes) {
        assertValidId(id);
        const doc = await SaleModel.findByIdAndUpdate(id, changes, { new: true, runValidators: true }).populate(SALE_POPULATE);
        return toDomain(doc);
    }

    async getNextControlNumber(branchId) {
        const counter = await SaleCounterModel.findOneAndUpdate(
            { branch: branchId },
            { $inc: { seq: 1 } },
            { upsert: true, new: true },
        );
        return counter.seq;
    }
}
