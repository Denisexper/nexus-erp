import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { MongoBranchRepository } from '#modules/branches/infrastructure/persistence/MongoBranchRepository.js';
import { MongoProductRepository } from '#modules/products/infrastructure/persistence/MongoProductRepository.js';

import { ProductOfferModel } from '../persistence/productOfferMongooseModel.js';
import { MongoProductOfferRepository } from '../persistence/MongoProductOfferRepository.js';
import { ListProductOffersUseCase } from '../../application/use-cases/listProductOffers.js';
import { GetProductOfferByIdUseCase } from '../../application/use-cases/getProductOfferById.js';
import { CreateProductOfferUseCase } from '../../application/use-cases/createProductOffer.js';
import { UpdateProductOfferUseCase } from '../../application/use-cases/updateProductOffer.js';
import { DeactivateProductOfferUseCase } from '../../application/use-cases/deactivateProductOffer.js';
import { ProductOfferController } from './productOffer.controller.js';

// --- Composition root ---
const productOfferRepository = new MongoProductOfferRepository();
const branchRepository = new MongoBranchRepository();
const productRepository = new MongoProductRepository();

const controller = new ProductOfferController({
    listProductOffers: new ListProductOffersUseCase(productOfferRepository),
    getProductOfferById: new GetProductOfferByIdUseCase(productOfferRepository),
    createProductOffer: new CreateProductOfferUseCase(productOfferRepository, branchRepository, productRepository),
    updateProductOffer: new UpdateProductOfferUseCase(productOfferRepository),
    deactivateProductOffer: new DeactivateProductOfferUseCase(productOfferRepository),
});

const router = Router();

const OFFER_AUDIT_FIELDS = ['branch', 'product', 'discountType', 'discountValue', 'startDate', 'endDate', 'isActive'];

const offerAudit = {
    entityModel: ProductOfferModel,
    snapshot: { fields: OFFER_AUDIT_FIELDS, populate: ['branch', 'product'] },
    compareFields: OFFER_AUDIT_FIELDS,
    resolveEntityName: (entity) => `${entity.product?.name || 'Producto'} (${entity.branch?.name || 'Sucursal'})`,
};

// Ofertas por sucursal (ERS pendiente, ver docs/features/ventas.txt): a
// diferencia del precio general (product-prices), una oferta solo aplica en
// la sucursal donde se creó. RN-PRE-001 (un producto en oferta no admite
// descuento adicional en la venta) se valida en Ventas, no acá.
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'offers.view',
        description: 'Listar ofertas',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id',
        permission: 'offers.view',
        description: 'Obtener una oferta',
        handler: controller.getOne,
        middlewares: []
    },
    {
        method: 'POST',
        path: '/',
        permission: 'offers.create',
        description: 'Crear nueva oferta',
        handler: controller.create,
        middlewares: [logAction({ ...offerAudit, action: 'create', resource: 'product_offers', responseKey: 'newOffer' })]
    },
    {
        method: 'PUT',
        path: '/:id',
        permission: 'offers.update',
        description: 'Actualizar oferta',
        handler: controller.update,
        middlewares: [logAction({ ...offerAudit, action: 'update', resource: 'product_offers', responseKey: 'offer' })]
    },
    {
        method: 'PATCH',
        path: '/:id/deactivate',
        permission: 'offers.deactivate',
        description: 'Desactivar oferta',
        handler: controller.deactivate,
        middlewares: [logAction({ ...offerAudit, action: 'update', resource: 'product_offers', responseKey: 'offer' })]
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

export const productOfferRoutes = routes;
export default router;
