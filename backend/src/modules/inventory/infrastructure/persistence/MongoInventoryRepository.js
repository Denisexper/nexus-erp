import mongoose from 'mongoose';
import { InventoryRepository } from '../../domain/InventoryRepository.js';
import { InventoryLot } from '../../domain/InventoryLot.js';
import { InventoryMovement } from '../../domain/InventoryMovement.js';
import { InvalidInventoryLotIdError, InsufficientQuantityForAdjustmentError } from '../../domain/errors.js';
import { InventoryLotModel } from './inventoryLotMongooseModel.js';
import { InventoryLocationDetailModel } from './inventoryLocationDetailMongooseModel.js';
import { InventoryMovementModel } from './inventoryMovementMongooseModel.js';
import { InventoryCostAverageModel } from './inventoryCostAverageMongooseModel.js';
import { InventoryLocationModel } from '#modules/locations/infrastructure/persistence/inventoryLocationMongooseModel.js';
import { VehicleLocationModel } from '#modules/locations/infrastructure/persistence/vehicleLocationMongooseModel.js';
import { LocationModel } from '#modules/locations/infrastructure/persistence/locationMongooseModel.js';
import { WarehouseModel } from '#modules/warehouses/infrastructure/persistence/warehouseMongooseModel.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new InvalidInventoryLotIdError();
    }
};

// ERS v1.1 6.9: inventory_location_details e inventory_movements referencian
// InventoryLocation (no Location directamente), que envuelve un Location
// (storage) o un VehicleLocation (vehículo, desde la Fase 3). Hoy todo
// movimiento que llega hasta este repositorio trae un Location id "plano"
// (los casos de uso de compras/ajustes/traslados no cambiaron) — estos dos
// helpers resuelven, de forma transparente, el InventoryLocation que lo
// envuelve, creándolo la primera vez que esa ubicación recibe stock.
async function resolveInventoryLocationIdForWrite(locationId, session) {
    const doc = await InventoryLocationModel.findOneAndUpdate(
        { location: locationId },
        { $setOnInsert: { locationType: 'storage', location: locationId } },
        { upsert: true, new: true, session },
    );
    return doc._id;
}

async function resolveInventoryLocationIdForRead(locationId) {
    const doc = await InventoryLocationModel.findOne({ location: locationId }).select('_id');
    return doc?._id ?? null;
}

// Para el Kardex sin un filtro de ubicación específico: ListMovementsUseCase
// pasa el conjunto completo de Location ids de la empresa (tenant scoping)
// como { $in: [...] } en vez de un solo id. findOne({ location: { $in } })
// solo devolvía UN InventoryLocation (el primero que Mongo encontrara), así
// que el Kardex "sin filtro" quedaba escondido detrás de una sola ubicación
// en vez de mostrar todas — este helper resuelve el conjunto completo.
async function resolveInventoryLocationIdsForRead(locationIds) {
    const docs = await InventoryLocationModel.find({ location: { $in: locationIds } }).select('_id');
    return docs.map((d) => d._id);
}

// ERS v1.1 — Fase 5: equivalente de lectura de resolveVehicleInventoryLocationIdForWrite,
// sin upsert — un vehículo que nunca se despachó no tiene VehicleLocation ni
// InventoryLocation todavía, y una consulta no debe crear ninguno de los dos.
async function resolveVehicleInventoryLocationIdForRead(vehicleId) {
    const vehicleLocation = await VehicleLocationModel.findOne({ vehicle: vehicleId }).select('_id');
    if (!vehicleLocation) return null;

    const doc = await InventoryLocationModel.findOne({ vehicleLocation: vehicleLocation._id }).select('_id');
    return doc?._id ?? null;
}

// ERS v1.1 — Fase 3: igual idea que resolveInventoryLocationIdForWrite, pero
// para un vehículo en vez de un Location. Un vehículo no tiene VehicleLocation
// hasta su primer despacho — se crea perezosamente acá (decisión de alcance:
// no se provisiona al dar de alta el vehículo).
async function resolveVehicleInventoryLocationIdForWrite(vehicleId, session) {
    let vehicleLocation = await VehicleLocationModel.findOneAndUpdate(
        { vehicle: vehicleId },
        { $setOnInsert: { vehicle: vehicleId } },
        { upsert: true, new: true, session },
    );

    const doc = await InventoryLocationModel.findOneAndUpdate(
        { vehicleLocation: vehicleLocation._id },
        { $setOnInsert: { locationType: 'vehicle', vehicleLocation: vehicleLocation._id } },
        { upsert: true, new: true, session },
    );
    return doc._id;
}

// Módulo Ventas (fase 3, sin capítulo ERS fijo todavía): resuelve, para una
// sucursal, el conjunto de InventoryLocation físicas que caen bajo ella
// (sucursal -> sus almacenes -> las ubicaciones de esos almacenes), más el
// almacén al que pertenece cada una — lo usan tanto la lectura de
// disponibilidad (getAvailableStockForProductAtBranch) como la salida FIFO
// (recordSaleExit), para no duplicar la misma cadena de joins dos veces.
async function resolveBranchInventoryLocations(branchId, session) {
    const warehouses = await WarehouseModel.find({ branch: branchId }).select('_id').session(session);
    const warehouseIds = warehouses.map((w) => w._id);

    const locations = await LocationModel.find({ warehouse: { $in: warehouseIds } }).select('_id warehouse').session(session);
    const warehouseByLocation = new Map(locations.map((l) => [l._id.toString(), l.warehouse]));
    const locationIds = locations.map((l) => l._id);

    const inventoryLocations = await InventoryLocationModel.find({ location: { $in: locationIds } }).select('_id location').session(session);
    const warehouseByInventoryLocation = new Map(
        inventoryLocations.map((d) => [d._id.toString(), warehouseByLocation.get(d.location.toString())]),
    );

    return {
        inventoryLocationIds: inventoryLocations.map((d) => d._id),
        warehouseByInventoryLocation,
    };
}

const LOT_POPULATE = [
    { path: 'product', select: 'name internalCode sku' },
];

const MOVEMENT_POPULATE = [
    { path: 'product', select: 'name internalCode sku' },
    { path: 'inventoryLot', select: 'lotCode' },
    { path: 'warehouse', select: 'name' },
    {
        path: 'inventoryLocation',
        populate: [
            { path: 'location', select: 'code' },
            { path: 'vehicleLocation', populate: { path: 'vehicle', select: 'plate brand model' } },
        ],
    },
    { path: 'user', select: 'name email' },
];

const toMovementDomain = (doc) =>
    doc
        ? new InventoryMovement({
              id: doc._id.toString(),
              product: doc.product,
              inventoryLot: doc.inventoryLot,
              warehouse: doc.warehouse,
              location: doc.inventoryLocation?.location ?? null,
              vehicle: doc.inventoryLocation?.vehicleLocation?.vehicle ?? null,
              movementType: doc.movementType,
              movementDate: doc.movementDate,
              quantityIn: doc.quantityIn,
              quantityOut: doc.quantityOut,
              unitCost: doc.unitCost,
              totalCost: doc.totalCost,
              referenceType: doc.referenceType,
              referenceId: doc.referenceId,
              user: doc.user,
              createdAt: doc.createdAt,
          })
        : null;

const toLotDomain = (doc) =>
    doc
        ? new InventoryLot({
              id: doc._id.toString(),
              company: doc.company,
              lotCode: doc.lotCode,
              product: doc.product,
              purchaseDetail: doc.purchaseDetail,
              receivedAt: doc.receivedAt,
              quantityReceived: doc.quantityReceived,
              quantityAssigned: doc.quantityAssigned,
              unitCost: doc.unitCost,
              totalCost: doc.totalCost,
              status: doc.status,
              createdAt: doc.createdAt,
          })
        : null;

// Compartido por findLotDetailsByLocation/findLotDetailsByVehicle: ambas
// consultan el mismo saldo (InventoryLocationDetail), solo cambia cómo se
// resuelve el InventoryLocation de entrada (storage vs. vehículo).
async function findLotDetailsForInventoryLocation(inventoryLocationId) {
    if (!inventoryLocationId) return [];

    const docs = await InventoryLocationDetailModel.find({ inventoryLocation: inventoryLocationId, quantity: { $gt: 0 } })
        .populate({
            path: 'inventoryLot',
            select: 'lotCode product',
            populate: { path: 'product', select: 'name internalCode' },
        });
    return docs.map((d) => ({ inventoryLot: d.inventoryLot, quantity: d.quantity }));
}

export class MongoInventoryRepository extends InventoryRepository {
    async findLots({ company, status, product, warehouse, page = 1, limit = 10 } = {}) {
        const filter = {};
        if (company) filter.company = company;
        if (status) filter.status = status;
        if (product) filter.product = product;

        // Para el formulario de traslados: solo lotes que de verdad tienen
        // existencias (quantity > 0) en alguna ubicación de ESE almacén, en
        // vez de listar todos los lotes ubicados en cualquier parte de la
        // empresa.
        if (warehouse) {
            const locationIds = await LocationModel.find({ warehouse }).select('_id');
            const inventoryLocationIds = await InventoryLocationModel.find({ location: { $in: locationIds.map((d) => d._id) } }).select('_id');
            const lotIdsWithStock = await InventoryLocationDetailModel.distinct('inventoryLot', {
                inventoryLocation: { $in: inventoryLocationIds.map((d) => d._id) },
                quantity: { $gt: 0 },
            });
            filter._id = { $in: lotIdsWithStock };
        }

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            InventoryLotModel.find(filter).populate(LOT_POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
            InventoryLotModel.countDocuments(filter),
        ]);

        return { items: docs.map(toLotDomain), total };
    }

    async findLotById(id, companyId) {
        assertValidId(id);
        const filter = companyId ? { _id: id, company: companyId } : { _id: id };
        const doc = await InventoryLotModel.findOne(filter).populate(LOT_POPULATE);
        return toLotDomain(doc);
    }

    async getNextLotCode(companyId) {
        const last = await InventoryLotModel.findOne({ company: companyId }).sort({ lotCode: -1 }).select('lotCode');
        const lastNumber = last ? parseInt(last.lotCode.split('-')[1], 10) || 0 : 0;
        return `LOT-${String(lastNumber + 1).padStart(5, '0')}`;
    }

    async createLotsFromPurchase(lots) {
        const docs = await InventoryLotModel.insertMany(
            lots.map((lot) => ({
                company: lot.company,
                lotCode: lot.lotCode,
                product: lot.product,
                purchaseDetail: lot.purchaseDetail,
                receivedAt: lot.receivedAt,
                quantityReceived: lot.quantityReceived,
                unitCost: lot.unitCost,
                totalCost: lot.totalCost,
                status: 'pending_placement',
            })),
        );
        return docs.map(toLotDomain);
    }

    async findLotsByPurchaseDetailIds(purchaseDetailIds, companyId) {
        if (!purchaseDetailIds || purchaseDetailIds.length === 0) return [];
        const docs = await InventoryLotModel.find({
            purchaseDetail: { $in: purchaseDetailIds },
            company: companyId,
        });
        return docs.map(toLotDomain);
    }

    async updateLotCost(lotId, { unitCost, totalCost }) {
        assertValidId(lotId);
        const doc = await InventoryLotModel.findByIdAndUpdate(
            lotId,
            { unitCost, totalCost },
            { new: true, runValidators: true },
        );
        return toLotDomain(doc);
    }

    // Transacción Mongo (Atlas corre siempre como replica set): las 4
    // escrituras del ERS 6.9.19 se confirman juntas o ninguna. Primer uso de
    // sesiones en este codebase — ver justificación en el plan de
    // implementación (RN-INV-007 vuelve irreversible una falla parcial acá,
    // a diferencia del resto de flujos multi-write de la app).
    async assignLotToLocation({ lot, location, warehouse, quantity, company, user, referenceType, referenceId }) {
        const session = await mongoose.startSession();
        try {
            let updatedLot;

            await session.withTransaction(async () => {
                const unitCost = lot.unitCost;
                const totalCost = round2(unitCost * quantity);
                const inventoryLocation = await resolveInventoryLocationIdForWrite(location, session);

                await InventoryMovementModel.create(
                    [
                        {
                            product: lot.product?._id || lot.product,
                            inventoryLot: lot.id,
                            warehouse,
                            inventoryLocation,
                            movementType: 'entry',
                            movementDate: new Date(),
                            quantityIn: quantity,
                            quantityOut: 0,
                            unitCost,
                            totalCost,
                            referenceType,
                            referenceId,
                            user,
                        },
                    ],
                    { session },
                );

                await InventoryLocationDetailModel.findOneAndUpdate(
                    { inventoryLot: lot.id, inventoryLocation },
                    { $inc: { quantity } },
                    { upsert: true, new: true, session },
                );

                const existingAverage = await InventoryCostAverageModel.findOne({ company, product: lot.product?._id || lot.product }).session(session);
                const previousQty = existingAverage?.quantityOnHand || 0;
                const previousValue = existingAverage?.inventoryValue || 0;
                const newQty = previousQty + quantity;
                const newValue = round2(previousValue + totalCost);
                const newAverageCost = newQty > 0 ? round2(newValue / newQty) : 0;

                await InventoryCostAverageModel.findOneAndUpdate(
                    { company, product: lot.product?._id || lot.product },
                    { quantityOnHand: newQty, inventoryValue: newValue, averageUnitCost: newAverageCost },
                    { upsert: true, session },
                );

                const newQuantityAssigned = round2(lot.quantityAssigned + quantity);
                const newStatus = newQuantityAssigned >= lot.quantityReceived ? 'placed' : 'partially_placed';

                const lotDoc = await InventoryLotModel.findByIdAndUpdate(
                    lot.id,
                    { quantityAssigned: newQuantityAssigned, status: newStatus },
                    { new: true, runValidators: true, session },
                );
                updatedLot = toLotDomain(lotDoc);
            });

            return updatedLot;
        } finally {
            await session.endSession();
        }
    }

    async getLocationStock(locationId) {
        const inventoryLocationId = await resolveInventoryLocationIdForRead(locationId);
        if (!inventoryLocationId) return 0;

        const result = await InventoryLocationDetailModel.aggregate([
            { $match: { inventoryLocation: inventoryLocationId } },
            { $group: { _id: null, stock: { $sum: '$quantity' } } },
        ]);
        return result[0]?.stock ?? 0;
    }

    async getLotQuantityAtLocation(lotId, locationId) {
        const inventoryLocationId = await resolveInventoryLocationIdForRead(locationId);
        if (!inventoryLocationId) return 0;

        const detail = await InventoryLocationDetailModel.findOne({ inventoryLot: lotId, inventoryLocation: inventoryLocationId });
        return detail?.quantity ?? 0;
    }

    async findLocationDetailsByLot(lotId) {
        const docs = await InventoryLocationDetailModel.find({ inventoryLot: lotId, quantity: { $gt: 0 } })
            .populate({ path: 'inventoryLocation', populate: { path: 'location', select: 'code warehouse type' } });
        return docs.map((d) => ({ location: d.inventoryLocation?.location, quantity: d.quantity }));
    }

    async findLotDetailsByLocation(locationId) {
        const inventoryLocationId = await resolveInventoryLocationIdForRead(locationId);
        return findLotDetailsForInventoryLocation(inventoryLocationId);
    }

    // ERS v1.1 — Fase 5: mercancía en tránsito de un vehículo — mismo saldo
    // real que findLotDetailsByLocation, solo que resuelto sobre la
    // ubicación de vehículo en vez de una física (ERS 6.9.22: visible por
    // vehículo y lote, sin considerarse disponible en destino).
    async findLotDetailsByVehicle(vehicleId) {
        const inventoryLocationId = await resolveVehicleInventoryLocationIdForRead(vehicleId);
        return findLotDetailsForInventoryLocation(inventoryLocationId);
    }

    // Punto de entrada público para que inventory-transfers resuelva, antes
    // de llamar a recordTransferLeg, a qué InventoryLocation corresponde
    // cada lado de un tramo del traslado — storage (Location) o vehículo.
    async resolveInventoryLocationId({ location, vehicle }, session) {
        if (location) return resolveInventoryLocationIdForWrite(location, session);
        if (vehicle) return resolveVehicleInventoryLocationIdForWrite(vehicle, session);
        throw new Error('resolveInventoryLocationId requiere location o vehicle');
    }

    // ERS v1.1 6.9/RN-INV-008 — Fase 3: un solo `warehouse` porque cada
    // llamada cubre un solo tramo (origen->vehículo al despachar,
    // vehículo->destino al recibir), nunca los dos almacenes del traslado a
    // la vez. `fromInventoryLocation`/`toInventoryLocation` ya vienen
    // resueltos por resolveInventoryLocationId — este método ya no sabe si
    // son storage o vehículo.
    async recordTransferLeg({ lot, warehouse, fromInventoryLocation, toInventoryLocation, quantity, company, user, referenceId }) {
        const session = await mongoose.startSession();
        try {
            let movements;

            await session.withTransaction(async () => {
                const unitCost = lot.unitCost;
                const totalCost = round2(unitCost * quantity);
                const product = lot.product?._id || lot.product;

                movements = await InventoryMovementModel.create(
                    [
                        {
                            product,
                            inventoryLot: lot.id,
                            warehouse,
                            inventoryLocation: fromInventoryLocation,
                            movementType: 'transfer',
                            movementDate: new Date(),
                            quantityIn: 0,
                            quantityOut: quantity,
                            unitCost,
                            totalCost,
                            referenceType: 'transfer',
                            referenceId,
                            user,
                        },
                        {
                            product,
                            inventoryLot: lot.id,
                            warehouse,
                            inventoryLocation: toInventoryLocation,
                            movementType: 'transfer',
                            movementDate: new Date(),
                            quantityIn: quantity,
                            quantityOut: 0,
                            unitCost,
                            totalCost,
                            referenceType: 'transfer',
                            referenceId,
                            user,
                        },
                    ],
                    // Mongoose exige `ordered: true` explícito al crear varios
                    // documentos dentro de una sesión transaccional.
                    { session, ordered: true },
                );

                await InventoryLocationDetailModel.findOneAndUpdate(
                    { inventoryLot: lot.id, inventoryLocation: fromInventoryLocation },
                    { $inc: { quantity: -quantity } },
                    { session },
                );

                await InventoryLocationDetailModel.findOneAndUpdate(
                    { inventoryLot: lot.id, inventoryLocation: toInventoryLocation },
                    { $inc: { quantity } },
                    { upsert: true, session },
                );
                // RN-INV-015: un traslado nunca toca inventory_cost_averages —
                // el costo promedio es global por empresa+producto y no cambia
                // por mover mercancía de una ubicación/almacén a otro.
            });

            return movements;
        } finally {
            await session.endSession();
        }
    }

    async findMovements({ location, vehicle, product, inventoryLot, warehouse, movementType, dateFrom, dateTo, page = 1, limit = 20 } = {}) {
        const filter = {};
        // ERS v1.1 — Fase 5: `vehicle` y `location` son mutuamente excluyentes
        // (mercancía en tránsito vs. en un almacén) — nunca se combinan en el
        // mismo query, y `vehicle` manda cuando viene presente.
        if (vehicle) {
            const inventoryLocationId = await resolveVehicleInventoryLocationIdForRead(vehicle);
            filter.inventoryLocation = inventoryLocationId ?? new mongoose.Types.ObjectId();
        } else if (location && location.$in) {
            const inventoryLocationIds = await resolveInventoryLocationIdsForRead(location.$in);
            // Ninguna de esas ubicaciones tuvo nunca un InventoryLocation:
            // devolver vacío en vez de caer a "sin filtro".
            filter.inventoryLocation = { $in: inventoryLocationIds.length ? inventoryLocationIds : [new mongoose.Types.ObjectId()] };
        } else if (location) {
            const inventoryLocationId = await resolveInventoryLocationIdForRead(location);
            // Si nunca se creó un InventoryLocation para esta Location, nunca
            // hubo movimientos ahí: devolver vacío en vez de caer a "sin filtro".
            filter.inventoryLocation = inventoryLocationId ?? new mongoose.Types.ObjectId();
        }
        if (product) filter.product = product;
        if (inventoryLot) filter.inventoryLot = inventoryLot;
        if (warehouse) filter.warehouse = warehouse;
        if (movementType) filter.movementType = movementType;
        if (dateFrom || dateTo) {
            filter.movementDate = {};
            if (dateFrom) filter.movementDate.$gte = new Date(dateFrom);
            if (dateTo) filter.movementDate.$lte = new Date(dateTo);
        }

        const skip = (page - 1) * limit;

        const [docs, total] = await Promise.all([
            InventoryMovementModel.find(filter).populate(MOVEMENT_POPULATE).sort({ movementDate: -1 }).skip(skip).limit(limit),
            InventoryMovementModel.countDocuments(filter),
        ]);

        return { items: docs.map(toMovementDomain), total };
    }

    // `location` (uso original: ajuste manual) o `vehicle` (ERS v1.1 — Fase
    // 3: dar por perdida la mercancía pendiente en un traslado con
    // discrepancia) — exactamente uno de los dos.
    async recordValuedAdjustment({ lot, warehouse, location, vehicle, quantity, direction, movementType, company, user, referenceId, referenceType }) {
        const session = await mongoose.startSession();
        try {
            let movement;

            await session.withTransaction(async () => {
                const product = lot.product?._id || lot.product;
                const inventoryLocation = location
                    ? await resolveInventoryLocationIdForWrite(location, session)
                    : await resolveVehicleInventoryLocationIdForWrite(vehicle, session);
                const existingAverage = await InventoryCostAverageModel.findOne({ company, product }).session(session);
                const previousQty = existingAverage?.quantityOnHand || 0;
                const previousValue = existingAverage?.inventoryValue || 0;

                let unitCost;
                let newQty;
                let newValue;

                if (direction === 'increase') {
                    // Vuelve al mismo lote: se valora a su propio costo (RN-INV-012).
                    unitCost = lot.unitCost;
                    const totalCost = round2(unitCost * quantity);
                    newQty = previousQty + quantity;
                    newValue = round2(previousValue + totalCost);

                    [movement] = await InventoryMovementModel.create(
                        [{ product, inventoryLot: lot.id, warehouse, inventoryLocation, movementType, movementDate: new Date(), quantityIn: quantity, quantityOut: 0, unitCost, totalCost, referenceType, referenceId, user }],
                        { session },
                    );

                    await InventoryLocationDetailModel.findOneAndUpdate(
                        { inventoryLot: lot.id, inventoryLocation },
                        { $inc: { quantity } },
                        { upsert: true, session },
                    );
                } else {
                    // Salida: se valora al costo promedio vigente de la empresa+producto
                    // (metodología de costo promedio ponderado), no al costo del lote.
                    unitCost = existingAverage?.averageUnitCost || lot.unitCost;
                    const totalCost = round2(unitCost * quantity);
                    newQty = previousQty - quantity;
                    newValue = round2(previousValue - totalCost);

                    [movement] = await InventoryMovementModel.create(
                        [{ product, inventoryLot: lot.id, warehouse, inventoryLocation, movementType, movementDate: new Date(), quantityIn: 0, quantityOut: quantity, unitCost, totalCost, referenceType, referenceId, user }],
                        { session },
                    );

                    await InventoryLocationDetailModel.findOneAndUpdate(
                        { inventoryLot: lot.id, inventoryLocation },
                        { $inc: { quantity: -quantity } },
                        { session },
                    );
                }

                const newAverageCost = newQty > 0 ? round2(newValue / newQty) : 0;
                await InventoryCostAverageModel.findOneAndUpdate(
                    { company, product },
                    { quantityOnHand: Math.max(newQty, 0), inventoryValue: Math.max(newValue, 0), averageUnitCost: newAverageCost },
                    { upsert: true, session },
                );
            });

            return movement;
        } finally {
            await session.endSession();
        }
    }

    // Suma de existencias de un producto en todos los lotes/ubicaciones de
    // una sucursal — usado por Ventas para validar disponibilidad de TODAS
    // las líneas de una venta antes de ejecutar la salida FIFO de ninguna
    // (no hay una única transacción cruzando varias llamadas a
    // recordSaleExit, así que esto reduce la ventana de una venta
    // parcialmente entregada por falta de stock en una línea posterior).
    async getAvailableStockForProductAtBranch(product, branch, companyId) {
        const { inventoryLocationIds } = await resolveBranchInventoryLocations(branch);
        if (inventoryLocationIds.length === 0) return 0;

        const lots = await InventoryLotModel.find({
            company: companyId,
            product,
            status: { $in: ['placed', 'partially_placed'] },
        }).select('_id');

        const result = await InventoryLocationDetailModel.aggregate([
            { $match: { inventoryLot: { $in: lots.map((l) => l._id) }, inventoryLocation: { $in: inventoryLocationIds } } },
            { $group: { _id: null, total: { $sum: '$quantity' } } },
        ]);

        return result[0]?.total || 0;
    }

    async recordSaleExit({ company, product, branch, quantity, user, referenceId }) {
        const session = await mongoose.startSession();
        let movements = [];
        try {
            await session.withTransaction(async () => {
                movements = [];
                let remaining = quantity;

                const { inventoryLocationIds, warehouseByInventoryLocation } = await resolveBranchInventoryLocations(branch, session);

                const existingAverage = await InventoryCostAverageModel.findOne({ company, product }).session(session);
                const previousQty = existingAverage?.quantityOnHand || 0;
                const previousValue = existingAverage?.inventoryValue || 0;
                // RN-INV-011 (metodología de costo promedio ponderado): la
                // salida se valora al costo promedio vigente de la empresa+
                // producto, no al costo de cada lote del que sale físicamente
                // — mismo criterio que recordValuedAdjustment en 'decrease'.
                const unitCost = existingAverage?.averageUnitCost || 0;

                if (inventoryLocationIds.length > 0) {
                    const lots = await InventoryLotModel.find({
                        company,
                        product,
                        status: { $in: ['placed', 'partially_placed'] },
                    }).sort({ receivedAt: 1 }).session(session);

                    for (const lot of lots) {
                        if (remaining <= 0) break;

                        const details = await InventoryLocationDetailModel.find({
                            inventoryLot: lot._id,
                            inventoryLocation: { $in: inventoryLocationIds },
                            quantity: { $gt: 0 },
                        }).session(session);

                        for (const detail of details) {
                            if (remaining <= 0) break;
                            const take = Math.min(detail.quantity, remaining);
                            if (take <= 0) continue;

                            const totalCost = round2(unitCost * take);
                            const [movement] = await InventoryMovementModel.create(
                                [{
                                    product,
                                    inventoryLot: lot._id,
                                    warehouse: warehouseByInventoryLocation.get(detail.inventoryLocation.toString()),
                                    inventoryLocation: detail.inventoryLocation,
                                    movementType: 'exit',
                                    movementDate: new Date(),
                                    quantityIn: 0,
                                    quantityOut: take,
                                    unitCost,
                                    totalCost,
                                    referenceType: 'sale',
                                    referenceId,
                                    user,
                                }],
                                { session },
                            );
                            movements.push(movement);

                            await InventoryLocationDetailModel.updateOne(
                                { _id: detail._id },
                                { $inc: { quantity: -take } },
                                { session },
                            );

                            remaining -= take;
                        }
                    }
                }

                // RN-INV-001: nunca existencias negativas — si entre todos los
                // lotes/ubicaciones de la sucursal no alcanza, se revierte todo.
                if (remaining > 0) throw new InsufficientQuantityForAdjustmentError();

                const totalCost = round2(unitCost * quantity);
                const newQty = previousQty - quantity;
                const newValue = round2(previousValue - totalCost);
                const newAverageCost = newQty > 0 ? round2(newValue / newQty) : 0;

                await InventoryCostAverageModel.findOneAndUpdate(
                    { company, product },
                    { quantityOnHand: Math.max(newQty, 0), inventoryValue: Math.max(newValue, 0), averageUnitCost: newAverageCost },
                    { upsert: true, session },
                );
            });

            return movements;
        } finally {
            await session.endSession();
        }
    }

    // ERS v1.1 6.9.16/RN-INV-018 — Fase 5: consulta de costo promedio vigente
    // y valor total del inventario por producto, con un chequeo de
    // consistencia al vuelo: la suma de inventory_location_details por
    // producto (todas sus ubicaciones, almacén o vehículo) debe conciliar
    // con la cantidad guardada en inventory_cost_averages. Nunca existió una
    // lectura de este catálogo hasta ahora — solo se escribía.
    async findCostAveragesWithReconciliation(companyId) {
        const averages = await InventoryCostAverageModel
            .find({ company: companyId })
            .populate({ path: 'product', select: 'name internalCode sku' });

        const actualsByProduct = await InventoryLotModel.aggregate([
            { $match: { company: new mongoose.Types.ObjectId(companyId) } },
            {
                $lookup: {
                    from: InventoryLocationDetailModel.collection.name,
                    localField: '_id',
                    foreignField: 'inventoryLot',
                    as: 'details',
                },
            },
            { $unwind: { path: '$details', preserveNullAndEmptyArrays: true } },
            { $group: { _id: '$product', actualQuantity: { $sum: { $ifNull: ['$details.quantity', 0] } } } },
        ]);
        const actualQuantityByProduct = new Map(
            actualsByProduct.map((a) => [a._id.toString(), a.actualQuantity]),
        );

        return averages.map((doc) => {
            const actualQuantity = round2(actualQuantityByProduct.get(doc.product?._id?.toString()) ?? 0);
            const storedQuantity = round2(doc.quantityOnHand);

            return {
                product: doc.product,
                quantityOnHand: doc.quantityOnHand,
                averageUnitCost: doc.averageUnitCost,
                inventoryValue: doc.inventoryValue,
                actualQuantity,
                // Tolerancia por redondeo flotante, no por drift real.
                reconciled: Math.abs(actualQuantity - storedQuantity) < 0.01,
                updatedAt: doc.updatedAt,
            };
        });
    }
}
