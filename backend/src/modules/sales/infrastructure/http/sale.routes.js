import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoBranchRepository } from '#modules/branches/infrastructure/persistence/MongoBranchRepository.js';
import { MongoClientRepository } from '#modules/clients/infrastructure/persistence/MongoClientRepository.js';
import { MongoProductRepository } from '#modules/products/infrastructure/persistence/MongoProductRepository.js';
import { MongoProductPriceRepository } from '#modules/product-prices/infrastructure/persistence/MongoProductPriceRepository.js';
import { MongoProductOfferRepository } from '#modules/product-offers/infrastructure/persistence/MongoProductOfferRepository.js';
import { MongoInventoryRepository } from '#modules/inventory/infrastructure/persistence/MongoInventoryRepository.js';
import { MongoCompanyRepository } from '#modules/companies/infrastructure/persistence/MongoCompanyRepository.js';

import { SaleModel } from '../persistence/saleMongooseModel.js';
import { MongoSaleRepository } from '../persistence/MongoSaleRepository.js';
import { ListSalesUseCase } from '../../application/use-cases/listSales.js';
import { GetSaleByIdUseCase } from '../../application/use-cases/getSaleById.js';
import { CreateSaleUseCase } from '../../application/use-cases/createSale.js';
import { UpdateSaleUseCase } from '../../application/use-cases/updateSale.js';
import { ConfirmSaleUseCase } from '../../application/use-cases/confirmSale.js';
import { DeliverSaleUseCase } from '../../application/use-cases/deliverSale.js';
import { CancelSaleUseCase } from '../../application/use-cases/cancelSale.js';
import { SaleController } from './sale.controller.js';

// --- Composition root ---
const saleRepository = new MongoSaleRepository();
const branchRepository = new MongoBranchRepository();
const clientRepository = new MongoClientRepository();
const productRepository = new MongoProductRepository();
const productPriceRepository = new MongoProductPriceRepository();
const productOfferRepository = new MongoProductOfferRepository();
const inventoryRepository = new MongoInventoryRepository();
const companyRepository = new MongoCompanyRepository();

const controller = new SaleController({
    listSales: new ListSalesUseCase(saleRepository),
    getSaleById: new GetSaleByIdUseCase(saleRepository),
    createSale: new CreateSaleUseCase(saleRepository, branchRepository, clientRepository, productRepository, productPriceRepository, productOfferRepository),
    updateSale: new UpdateSaleUseCase(saleRepository, clientRepository, productRepository, productPriceRepository, productOfferRepository),
    confirmSale: new ConfirmSaleUseCase(saleRepository),
    deliverSale: new DeliverSaleUseCase(saleRepository, inventoryRepository),
    cancelSale: new CancelSaleUseCase(saleRepository),
    companyRepository,
});

const router = Router();

const saleAudit = {
    entityModel: SaleModel,
    snapshot: { fields: ['branch', 'client', 'documentType', 'controlNumber', 'status', 'paymentMethod', 'total'] },
    resolveEntityName: (entity) => `Venta ${entity.controlNumber ? `#${entity.controlNumber}` : '(cotización)'}`,
};

// Núcleo de Ventas (ERS pendiente, ver docs/features/ventas.txt): cotización
// -> confirmar -> entregar (descuenta inventario FIFO, ver
// InventoryRepository.recordSaleExit) -> cancelar (solo antes de entregar).
// La anulación posterior a una entrega es responsabilidad de Devoluciones.
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'sales.view',
        description: 'Listar ventas',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id',
        permission: 'sales.view',
        description: 'Obtener una venta',
        handler: controller.getOne,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id/invoice',
        permission: 'sales.view',
        description: 'Descargar la factura/CCF en PDF',
        handler: controller.getInvoicePdf,
        middlewares: []
    },
    {
        method: 'POST',
        path: '/',
        permission: 'sales.create',
        description: 'Crear nueva venta (cotización)',
        handler: controller.create,
        middlewares: [logAction({ ...saleAudit, action: 'create', resource: 'sales', responseKey: 'newSale' })]
    },
    {
        method: 'PUT',
        path: '/:id',
        permission: 'sales.update',
        description: 'Editar una venta mientras es cotización',
        handler: controller.update,
        middlewares: [logAction({ ...saleAudit, action: 'update', resource: 'sales', responseKey: 'sale' })]
    },
    {
        method: 'PATCH',
        path: '/:id/confirm',
        permission: 'sales.confirm',
        description: 'Confirmar una venta sin entregar',
        handler: controller.confirm,
        middlewares: [logAction({ ...saleAudit, action: 'update', resource: 'sales', responseKey: 'sale' })]
    },
    {
        method: 'PATCH',
        path: '/:id/deliver',
        permission: 'sales.deliver',
        description: 'Confirmar y entregar una venta (descuenta inventario)',
        handler: controller.deliver,
        middlewares: [logAction({ ...saleAudit, action: 'update', resource: 'sales', responseKey: 'sale' })]
    },
    {
        method: 'PATCH',
        path: '/:id/cancel',
        permission: 'sales.cancel',
        description: 'Cancelar una venta antes de entregarla',
        handler: controller.cancel,
        middlewares: [logAction({ ...saleAudit, action: 'update', resource: 'sales', responseKey: 'sale' })]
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

export const saleRoutes = routes;
export default router;
