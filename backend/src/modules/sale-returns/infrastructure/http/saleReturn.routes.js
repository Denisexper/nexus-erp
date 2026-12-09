import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoSaleRepository } from '#modules/sales/infrastructure/persistence/MongoSaleRepository.js';
import { MongoInventoryRepository } from '#modules/inventory/infrastructure/persistence/MongoInventoryRepository.js';
import { MongoLocationRepository } from '#modules/locations/infrastructure/persistence/MongoLocationRepository.js';
import { MongoBranchRepository } from '#modules/branches/infrastructure/persistence/MongoBranchRepository.js';
import { MongoWarehouseRepository } from '#modules/warehouses/infrastructure/persistence/MongoWarehouseRepository.js';

import { SaleReturnModel } from '../persistence/saleReturnMongooseModel.js';
import { MongoSaleReturnRepository } from '../persistence/MongoSaleReturnRepository.js';
import { ListSaleReturnsUseCase } from '../../application/use-cases/listSaleReturns.js';
import { GetSaleReturnByIdUseCase } from '../../application/use-cases/getSaleReturnById.js';
import { CreateSaleReturnUseCase } from '../../application/use-cases/createSaleReturn.js';
import { ApproveSaleReturnUseCase } from '../../application/use-cases/approveSaleReturn.js';
import { RejectSaleReturnUseCase } from '../../application/use-cases/rejectSaleReturn.js';
import { SaleReturnController } from './saleReturn.controller.js';

// --- Composition root ---
const saleReturnRepository = new MongoSaleReturnRepository();
const saleRepository = new MongoSaleRepository();
const inventoryRepository = new MongoInventoryRepository();
const locationRepository = new MongoLocationRepository();
const branchRepository = new MongoBranchRepository();
const warehouseRepository = new MongoWarehouseRepository();

const controller = new SaleReturnController({
    listSaleReturns: new ListSaleReturnsUseCase(saleReturnRepository),
    getSaleReturnById: new GetSaleReturnByIdUseCase(saleReturnRepository),
    createSaleReturn: new CreateSaleReturnUseCase(saleReturnRepository, saleRepository, inventoryRepository, locationRepository, branchRepository, warehouseRepository),
    approveSaleReturn: new ApproveSaleReturnUseCase(saleReturnRepository, inventoryRepository, locationRepository),
    rejectSaleReturn: new RejectSaleReturnUseCase(saleReturnRepository),
});

const router = Router();

const saleReturnAudit = {
    entityModel: SaleReturnModel,
    snapshot: { fields: ['sale', 'saleDetail', 'product', 'quantity', 'lot', 'location', 'reason', 'status', 'refundAmount'] },
    resolveEntityName: (entity) => `Devolución de ${entity.product?.name || 'producto'}`,
};

// Devoluciones (ERS pendiente, ver docs/features/ventas.txt): solo sobre
// ventas entregadas, nunca modifica la venta original — queda como
// movimiento compensatorio de Kardex (movementType/referenceType 'return').
// Flujo de 2 pasos: crear (pendiente, sin tocar stock) -> aprobar (reingresa
// stock) o rechazar (no toca nada).
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'sales.return.view',
        description: 'Listar devoluciones',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id',
        permission: 'sales.return.view',
        description: 'Obtener una devolución',
        handler: controller.getOne,
        middlewares: []
    },
    {
        method: 'POST',
        path: '/',
        permission: 'sales.return.create',
        description: 'Solicitar una devolución sobre una venta entregada',
        handler: controller.create,
        middlewares: [logAction({ ...saleReturnAudit, action: 'create', resource: 'sale_returns', responseKey: 'newSaleReturn' })]
    },
    {
        method: 'PATCH',
        path: '/:id/approve',
        permission: 'sales.return.approve',
        description: 'Aprobar una devolución (reingresa inventario)',
        handler: controller.approve,
        middlewares: [logAction({ ...saleReturnAudit, action: 'update', resource: 'sale_returns', responseKey: 'saleReturn' })]
    },
    {
        method: 'PATCH',
        path: '/:id/reject',
        permission: 'sales.return.approve',
        description: 'Rechazar una devolución',
        handler: controller.reject,
        middlewares: [logAction({ ...saleReturnAudit, action: 'update', resource: 'sale_returns', responseKey: 'saleReturn' })]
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

export const saleReturnRoutes = routes;
export default router;
