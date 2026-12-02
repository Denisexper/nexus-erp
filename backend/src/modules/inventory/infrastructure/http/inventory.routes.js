import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoLocationRepository } from '#modules/locations/infrastructure/persistence/MongoLocationRepository.js';
import { MongoWarehouseRepository } from '#modules/warehouses/infrastructure/persistence/MongoWarehouseRepository.js';
import { MongoBranchRepository } from '#modules/branches/infrastructure/persistence/MongoBranchRepository.js';
import { MongoEmployeeRepository } from '#modules/employees/infrastructure/persistence/MongoEmployeeRepository.js';
import { MongoVehicleRepository } from '#modules/vehicles/infrastructure/persistence/MongoVehicleRepository.js';

import { InventoryLotModel } from '../persistence/inventoryLotMongooseModel.js';
import { InventoryMovementModel } from '../persistence/inventoryMovementMongooseModel.js';
import { MongoInventoryRepository } from '../persistence/MongoInventoryRepository.js';
import { ListInventoryLotsUseCase } from '../../application/use-cases/listInventoryLots.js';
import { GetInventoryLotByIdUseCase } from '../../application/use-cases/getInventoryLotById.js';
import { AssignLotToLocationUseCase } from '../../application/use-cases/assignLotToLocation.js';
import { ListMovementsUseCase } from '../../application/use-cases/listMovements.js';
import { RegisterInventoryAdjustmentUseCase } from '../../application/use-cases/registerInventoryAdjustment.js';
import { GetLotLocationDetailsUseCase } from '../../application/use-cases/getLotLocationDetails.js';
import { GetLocationStockDetailUseCase } from '../../application/use-cases/getLocationStockDetail.js';
import { GetVehicleStockDetailUseCase } from '../../application/use-cases/getVehicleStockDetail.js';
import { ListCostAveragesUseCase } from '../../application/use-cases/listCostAverages.js';
import { InventoryController } from './inventory.controller.js';

// --- Composition root ---
const inventoryRepository = new MongoInventoryRepository();
const locationRepository = new MongoLocationRepository();
const warehouseRepository = new MongoWarehouseRepository();
const branchRepository = new MongoBranchRepository();
const employeeRepository = new MongoEmployeeRepository();
const vehicleRepository = new MongoVehicleRepository();

const controller = new InventoryController({
    listInventoryLots: new ListInventoryLotsUseCase(inventoryRepository),
    getInventoryLotById: new GetInventoryLotByIdUseCase(inventoryRepository),
    assignLotToLocation: new AssignLotToLocationUseCase(inventoryRepository, locationRepository, branchRepository, warehouseRepository),
    listMovements: new ListMovementsUseCase(inventoryRepository, branchRepository, warehouseRepository, locationRepository, employeeRepository, vehicleRepository),
    registerInventoryAdjustment: new RegisterInventoryAdjustmentUseCase(inventoryRepository, locationRepository, branchRepository, warehouseRepository),
    getLotLocationDetails: new GetLotLocationDetailsUseCase(inventoryRepository),
    getLocationStockDetail: new GetLocationStockDetailUseCase(inventoryRepository, locationRepository, branchRepository, warehouseRepository),
    getVehicleStockDetail: new GetVehicleStockDetailUseCase(inventoryRepository, vehicleRepository, branchRepository, employeeRepository),
    listCostAverages: new ListCostAveragesUseCase(inventoryRepository),
});

const router = Router();

const inventoryLotAudit = {
    entityModel: InventoryLotModel,
    snapshot: { fields: ['company', 'lotCode', 'product', 'purchaseDetail', 'quantityReceived', 'quantityAssigned', 'unitCost', 'totalCost', 'status'] },
    // InventoryLot no tiene campo `name`: usamos el código visible (LOT-00001).
    resolveEntityName: (entity) => entity.lotCode,
};

const movementAudit = {
    entityModel: InventoryMovementModel,
    snapshot: { fields: ['product', 'inventoryLot', 'warehouse', 'inventoryLocation', 'movementType', 'quantityIn', 'quantityOut', 'unitCost', 'totalCost', 'referenceType', 'referenceId'] },
    // InventoryMovement no tiene campo `name`: describimos el ajuste por tipo+cantidad.
    resolveEntityName: (entity) => `${entity.movementType === 'return' ? 'Devolución' : 'Ajuste'} · ${entity.quantityIn || entity.quantityOut} u.`,
};

// Módulo de Inventario (ERS v1.0, cap. 6.9), Fase 1: lotes + asignación a
// ubicación. El lote se crea automático al confirmar una compra
// (createPurchase.js), no hay endpoint para crearlo a mano — por eso no
// existe un POST /lots acá. `inventory.lots.view`/`inventory.location.assign`
// son los nombres de permiso que el propio ERS 6.9.17 sugiere.
//
// Fase 4 de ERS v1.1: `inventory.view` es la clave general de "lectura de
// existencias" que pide el plan de Traslados — se agrega como alternativa
// (OR) a `inventory.lots.view` en las lecturas de stock, para poder otorgar
// un acceso de solo-ver sin dar el resto de permisos de `inventory.lots.*`.
const routes = [
    {
        method: 'GET',
        path: '/lots',
        permission: ['inventory.lots.view', 'inventory.view'],
        description: 'Listar lotes de inventario',
        handler: controller.getAllLots,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/lots/:id',
        permission: ['inventory.lots.view', 'inventory.view'],
        description: 'Obtener un lote de inventario',
        handler: controller.getOneLot,
        middlewares: []
    },
    {
        // Para el formulario de traslados: solo las ubicaciones donde este
        // lote realmente tiene existencias, no todas las del almacén.
        method: 'GET',
        path: '/lots/:id/locations',
        permission: ['inventory.lots.view', 'inventory.view'],
        description: 'Ubicaciones donde un lote tiene existencias',
        handler: controller.getLotLocations,
        middlewares: []
    },
    {
        // Para el detalle de Ubicaciones, que hoy no muestra contenido.
        method: 'GET',
        path: '/locations/:id/stock',
        permission: ['inventory.lots.view', 'inventory.view'],
        description: 'Existencias (lote + producto + cantidad) de una ubicación',
        handler: controller.getLocationStock,
        middlewares: []
    },
    {
        method: 'POST',
        path: '/lots/:id/assign',
        permission: 'inventory.location.assign',
        description: 'Asignar mercancía de un lote a una ubicación física',
        handler: controller.assignLot,
        middlewares: [logAction({ ...inventoryLotAudit, action: 'update', resource: 'inventory_lots', responseKey: 'data' })]
    },
    {
        // Fase 4: reemplaza al kardex.getMovements viejo — mismo propósito
        // (consulta de solo lectura), ahora sobre datos reales con lote y costo.
        method: 'GET',
        path: '/movements',
        permission: 'inventory.kardex.view',
        description: 'Consultar movimientos de inventario (Kardex)',
        handler: controller.getAllMovements,
        middlewares: []
    },
    {
        // Fase 5: ajuste/devolución manual (ERS RN-INV-012) — la única vía
        // para corregir existencias por fuera de compras/traslados.
        method: 'POST',
        path: '/lots/:id/adjust',
        permission: 'inventory.adjust',
        description: 'Registrar ajuste o devolución manual sobre un lote',
        handler: controller.adjustLot,
        middlewares: [logAction({ ...movementAudit, action: 'create', resource: 'inventory_movements', responseKey: 'newInventoryMovement' })]
    },
    {
        // Fase 5 de ERS v1.1 (Traslados/Flota): mercancía en tránsito de un
        // vehículo — equivalente a GET /locations/:id/stock pero sobre la
        // ubicación de vehículo. Le da ruta real al permiso que la Fase 4
        // había dejado pendiente (ver [[project_ers_v1.1_traslados_plan_session]]).
        method: 'GET',
        path: '/vehicles/:id/stock',
        permission: 'inventory.transit.view',
        description: 'Mercancía en tránsito de un vehículo (lote + producto + cantidad)',
        handler: controller.getVehicleStock,
        middlewares: []
    },
    {
        // Fase 5 de ERS v1.1: costo promedio vigente y valor de inventario
        // por producto (ERS 6.9.16), con el chequeo de consistencia de
        // RN-INV-018 ya resuelto en la respuesta (`reconciled`/`actualQuantity`).
        method: 'GET',
        path: '/cost-averages',
        permission: 'inventory.cost.view',
        description: 'Costo promedio y valor de inventario vigente por producto',
        handler: controller.getCostAverages,
        middlewares: []
    }
];

routes.forEach(route => {
    const requiredPermissions = Array.isArray(route.permission) ? route.permission : [route.permission];
    const allMiddlewares = [
        authMiddleware,
        checkPermission(...requiredPermissions),
        ...route.middlewares
    ];

    router[route.method.toLowerCase()](
        route.path,
        ...allMiddlewares,
        route.handler
    );
});

export const inventoryRoutes = routes;
export default router;
