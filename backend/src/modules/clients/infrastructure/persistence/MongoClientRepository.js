import mongoose from 'mongoose';
import { ClientRepository } from '../../domain/ClientRepository.js';
import { Client } from '../../domain/Client.js';
import { InvalidClientIdError } from '../../domain/errors.js';
import { ClientModel } from './clientMongooseModel.js';

const toDomain = (doc) =>
    doc
        ? new Client({
              id: doc._id.toString(),
              company: doc.company,
              clientType: doc.clientType,
              name: doc.name,
              businessName: doc.businessName,
              documentType: doc.documentType,
              documentNumber: doc.documentNumber,
              nrc: doc.nrc,
              economicActivity: doc.economicActivity,
              email: doc.email,
              phone: doc.phone,
              address: doc.address,
              department: doc.department,
              municipality: doc.municipality,
              district: doc.district,
              isActive: doc.isActive,
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
          })
        : null;

const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new InvalidClientIdError();
    }
};

const POPULATE = [
    { path: 'department', select: 'code name shortName' },
    { path: 'municipality', select: 'code name' },
    { path: 'district', select: 'code name' },
];

// Nunca se guarda '' en un campo opcional: el índice parcial de
// documentNumber (y la lectura en general) tratan "existe" como "tiene
// valor real", igual que product.sku.
const dropEmptyStrings = (data) =>
    Object.fromEntries(Object.entries(data).filter(([, value]) => value !== '' && value !== undefined));

/**
 * Adaptador concreto del puerto ClientRepository usando Mongoose. Único
 * archivo del módulo que conoce sintaxis de Mongo.
 */
export class MongoClientRepository extends ClientRepository {
    async findAll({ search, company, clientType, isActive, page = 1, limit = 10 } = {}) {
        const filter = {};

        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: 'i' } },
                { businessName: { $regex: search, $options: 'i' } },
                { documentNumber: { $regex: search, $options: 'i' } },
            ];
        }

        if (company) filter.company = company;
        if (clientType) filter.clientType = clientType;

        if (isActive !== undefined && isActive !== '') {
            filter.isActive = isActive === true || isActive === 'true';
        }

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            ClientModel.find(filter)
                .populate(POPULATE)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            ClientModel.countDocuments(filter),
        ]);

        return { items: docs.map(toDomain), total };
    }

    async findById(id, companyId) {
        assertValidId(id);
        const doc = await ClientModel.findOne({ _id: id, company: companyId }).populate(POPULATE);
        return toDomain(doc);
    }

    async findByDocumentNumberAndCompany(documentNumber, companyId) {
        if (!documentNumber) return null;
        const doc = await ClientModel.findOne({ documentNumber, company: companyId });
        return toDomain(doc);
    }

    async create(client) {
        const doc = await ClientModel.create(
            dropEmptyStrings({
                company: client.company,
                clientType: client.clientType,
                name: client.name,
                businessName: client.businessName,
                documentType: client.documentType,
                documentNumber: client.documentNumber,
                nrc: client.nrc,
                economicActivity: client.economicActivity,
                email: client.email,
                phone: client.phone,
                address: client.address,
                department: client.department,
                municipality: client.municipality,
                district: client.district,
            }),
        );
        const populated = await doc.populate(POPULATE);
        return toDomain(populated);
    }

    async update(id, changes) {
        assertValidId(id);
        const doc = await ClientModel.findByIdAndUpdate(id, dropEmptyStrings(changes), {
            new: true,
            runValidators: true,
        }).populate(POPULATE);
        return toDomain(doc);
    }
}
