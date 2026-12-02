import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoInventoryRepository } from '#modules/inventory/infrastructure/persistence/MongoInventoryRepository.js';
import { MongoWarehouseRepository } from '#modules/warehouses/infrastructure/persistence/MongoWarehouseRepository.js';
import { MongoLocationRepository } from '#modules/locations/infrastructure/persistence/MongoLocationRepository.js';
import { MongoBranchRepository } from '#modules/branches/infrastructure/persistence/MongoBranchRepository.js';
import { MongoVehicleRepository } from '#modules/vehicles/infrastructure/persistence/MongoVehicleRepository.js';
import { MongoEmployeeRepository } from '#modules/employees/infrastructure/persistence/MongoEmployeeRepository.js';

import { InventoryTransferModel } from '../persistence/inventoryTransferMongooseModel.js';
import { MongoInventoryTransferRepository } from '../persistence/MongoInventoryTransferRepository.js';
import { CreateTransferUseCase } from '../../application/use-cases/createTransfer.js';
import { AuthorizeTransferUseCase } from '../../application/use-cases/authorizeTransfer.js';
import { DispatchTransferUseCase } from '../../application/use-cases/dispatchTransfer.js';
import { ReceiveTransferUseCase } from '../../application/use-cases/receiveTransfer.js';
import { ReportTransferIncidentUseCase } from '../../application/use-cases/reportIncident.js';
import { ResolveIncidentUseCase } from '../../application/use-cases/resolveIncident.js';
import { CancelTransferUseCase } from '../../application/use-cases/cancelTransfer.js';
import { ListTransfersUseCase } from '../../application/use-cases/listTransfers.js';
import { GetTransferByIdUseCase } from '../../application/use-cases/getTransferById.js';
import { InventoryTransferController } from './inventoryTransfer.controller.js';

// --- Composition root ---
const inventoryTransferRepository = new MongoInventoryTransferRepository();
const inventoryRepository = new MongoInventoryRepository();
const warehouseRepository = new MongoWarehouseRepository();
const locationRepository = new MongoLocationRepository();
const branchRepository = new MongoBranchRepository();
const vehicleRepository = new MongoVehicleRepository();
const employeeRepository = new MongoEmployeeRepository();

const controller = new InventoryTransferController({
    createTransfer: new CreateTransferUseCase(inventoryTransferRepository, inventoryRepository, warehouseRepository, locationRepository, branchRepository),
    authorizeTransfer: new AuthorizeTransferUseCase(inventoryTransferRepository),
    dispatchTransfer: new DispatchTransferUseCase(inventoryTransferRepository, inventoryRepository, vehicleRepository, employeeRepository, branchRepository),
    receiveTransfer: new ReceiveTransferUseCase(inventoryTransferRepository, inventoryRepository),
    reportIncident: new ReportTransferIncidentUseCase(inventoryTransferRepository),
    resolveIncident: new ResolveIncidentUseCase(inventoryTransferRepository, inventoryRepository),
    cancelTransfer: new CancelTransferUseCase(inventoryTransferRepository),
    listTransfers: new ListTransfersUseCase(inventoryTransferRepository),
    getTransferById: new GetTransferByIdUseCase(inventoryTransferRepository),
});

const router = Router();

const transferAudit = {
    entityModel: InventoryTransferModel,
    snapshot: { fields: ['company', 'transferCode', 'sourceWarehouse', 'destinationWarehouse', 'vehicle', 'driverEmployee', 'status', 'notes'] },
    // InventoryTransfer no tiene campo `name`: usamos el código visible (TRF-00001).
    resolveEntityName: (entity) => entity.transferCode,
};

// Módulo de Traslados de Inventario (ERS v1.1, cap. 6.9) — Fase 3: máquina de
// estados ampliada y movimiento de dos tramos (RN-INV-008/009/019):
// DRAFT -> AUTHORIZED -> IN_TRANSIT -> PARTIALLY_RECEIVED -> RECEIVED, con
// las ramas WITH_DISCREPANCY y CANCELLED. Fase 4: `inventory.transfer` queda
// como permiso "paraguas" para listar/crear/cancelar; cada transición de
// estado que el plan marcó como clave nueva tiene su propio permiso granular.
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'inventory.transfer',
        description: 'Listar traslados de inventario',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id',
        permission: 'inventory.transfer',
        description: 'Obtener un traslado de inventario',
        handler: controller.getOne,
        middlewares: []
    },
    {
        method: 'POST',
        path: '/',
        permission: 'inventory.transfer',
        description: 'Crear traslado de inventario (planificación, no mueve stock todavía)',
        handler: controller.create,
        middlewares: [logAction({ ...transferAudit, action: 'create', resource: 'inventory_transfers', responseKey: 'newInventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/authorize',
        permission: 'inventory.transfer.authorize',
        description: 'Autorizar traslado (DRAFT -> AUTHORIZED)',
        handler: controller.authorize,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/dispatch',
        permission: 'inventory.transfer.dispatch',
        description: 'Despachar traslado: asigna vehículo/conductor y escribe origen -> vehículo',
        handler: controller.dispatch,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/receive',
        permission: 'inventory.transfer.receive',
        description: 'Recibir traslado (total o parcial): escribe vehículo -> destino',
        handler: controller.receive,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/incident',
        permission: 'inventory.transfer.discrepancy',
        description: 'Reportar discrepancia en un traslado despachado',
        handler: controller.reportIncident,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/resolve-incident',
        permission: 'inventory.transfer.discrepancy',
        description: 'Resolver discrepancia de un traslado (reanudar o dar por perdida la mercancía pendiente)',
        handler: controller.resolveIncident,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/cancel',
        permission: 'inventory.transfer',
        description: 'Cancelar traslado (solo antes de despachar)',
        handler: controller.cancel,
        middlewares: [logAction({ ...transferAudit, action: 'update', resource: 'inventory_transfers', responseKey: 'inventoryTransfer' })]
    }
];

routes.forEach(route => {
    const allMiddlewares = [
        authMiddleware,
        checkPermission(route.permission),
        ...route.middlewares
    ];

    router[route.method.toLowerCase()](
        route.path,
        ...allMiddlewares,
        route.handler
    );
});

export const inventoryTransferRoutes = routes;
export default router;
