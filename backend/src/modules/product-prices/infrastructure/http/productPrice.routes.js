import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoProductRepository } from '#modules/products/infrastructure/persistence/MongoProductRepository.js';
import { MongoInventoryRepository } from '#modules/inventory/infrastructure/persistence/MongoInventoryRepository.js';

import { ProductPriceModel } from '../persistence/productPriceMongooseModel.js';
import { MongoProductPriceRepository } from '../persistence/MongoProductPriceRepository.js';
import { ListProductPricesUseCase } from '../../application/use-cases/listProductPrices.js';
import { ListProductPriceHistoryUseCase } from '../../application/use-cases/listProductPriceHistory.js';
import { SetProductPriceUseCase } from '../../application/use-cases/setProductPrice.js';
import { ProductPriceController } from './productPrice.controller.js';

// --- Composition root ---
const productPriceRepository = new MongoProductPriceRepository();
const productRepository = new MongoProductRepository();
const inventoryRepository = new MongoInventoryRepository();

const controller = new ProductPriceController({
    listProductPrices: new ListProductPricesUseCase(productRepository, productPriceRepository, inventoryRepository),
    listProductPriceHistory: new ListProductPriceHistoryUseCase(productPriceRepository, productRepository),
    setProductPrice: new SetProductPriceUseCase(productPriceRepository, productRepository, inventoryRepository),
});

const router = Router();

const priceAudit = {
    entityModel: ProductPriceModel,
    snapshot: { fields: ['product', 'price', 'marginPercent', 'validFrom'] },
    resolveEntityName: (entity) => entity.product?.name || 'Producto',
};

// Catálogo de precios de venta (ERS pendiente, ver docs/features/ventas.txt):
// precio general por empresa (igual para todas las sucursales), con
// historial completo. Las ofertas por sucursal viven en product-offers.
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'pricing.view',
        description: 'Listar productos con su precio vigente',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:productId/history',
        permission: 'pricing.view',
        description: 'Ver historial de precios de un producto',
        handler: controller.getHistory,
        middlewares: []
    },
    {
        method: 'PUT',
        path: '/:productId',
        permission: 'pricing.update',
        description: 'Fijar el precio vigente de un producto',
        handler: controller.setPrice,
        middlewares: [logAction({ ...priceAudit, action: 'create', resource: 'product_prices', responseKey: 'newPrice' })]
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

export const productPriceRoutes = routes;
export default router;
