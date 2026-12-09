import { Router } from 'express';
import { authMiddleware } from '#shared/middleware/auth.middleware.js';
import { checkPermission } from '#shared/middleware/checkPermission.middleware.js';
import { logAction } from '#modules/logs/infrastructure/audit/logAction.middleware.js';
import { createEntityHistoryHandler } from '#modules/logs/infrastructure/audit/entityHistory.handler.js';
import { MongoGeoRepository } from '#modules/geo/infrastructure/persistence/MongoGeoRepository.js';

import { ClientModel } from '../persistence/clientMongooseModel.js';
import { MongoClientRepository } from '../persistence/MongoClientRepository.js';
import { ListClientsUseCase } from '../../application/use-cases/listClients.js';
import { GetClientByIdUseCase } from '../../application/use-cases/getClientById.js';
import { CreateClientUseCase } from '../../application/use-cases/createClient.js';
import { UpdateClientUseCase } from '../../application/use-cases/updateClient.js';
import { ActivateClientUseCase } from '../../application/use-cases/activateClient.js';
import { DeactivateClientUseCase } from '../../application/use-cases/deactivateClient.js';
import { ClientController } from './client.controller.js';

// --- Composition root ---
const clientRepository = new MongoClientRepository();
const geoRepository = new MongoGeoRepository();

const controller = new ClientController({
    listClients: new ListClientsUseCase(clientRepository),
    getClientById: new GetClientByIdUseCase(clientRepository),
    createClient: new CreateClientUseCase(clientRepository, geoRepository),
    updateClient: new UpdateClientUseCase(clientRepository, geoRepository),
    activateClient: new ActivateClientUseCase(clientRepository),
    deactivateClient: new DeactivateClientUseCase(clientRepository),
});

const router = Router();

// El handler de historial es genérico (compartido por todos los módulos) y no
// filtra por tenant, así que la ownership check se hace acá, igual que en
// branches.routes.js.
const requireOwnCompanyClient = async (req, res, next) => {
    try {
        const doc = await ClientModel.findOne({ _id: req.params.id, company: req.user.companyId }).select('_id');
        if (!doc) return res.status(404).json({ msj: 'Cliente no encontrado' });
        next();
    } catch (error) {
        res.status(400).json({ msj: 'Id no válido' });
    }
};

const CLIENT_AUDIT_FIELDS = [
    'clientType', 'name', 'businessName', 'documentType', 'documentNumber',
    'nrc', 'economicActivity', 'email', 'phone', 'address',
    'department', 'municipality', 'district', 'isActive',
];

const clientAudit = {
    entityModel: ClientModel,
    snapshot: { fields: ['company', ...CLIENT_AUDIT_FIELDS], populate: ['department', 'municipality', 'district'] },
    compareFields: CLIENT_AUDIT_FIELDS,
    resolveEntityName: (entity) => entity.businessName || entity.name || 'Consumidor final',
};

// Catálogo de clientes que Ventas necesita para facturar (Factura o CCF) —
// view/create/update/activate/deactivate, mismo criterio que branches.
const routes = [
    {
        method: 'GET',
        path: '/',
        permission: 'clients.view',
        description: 'Listar clientes',
        handler: controller.getAll,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id',
        permission: 'clients.view',
        description: 'Obtener un cliente',
        handler: controller.getOne,
        middlewares: []
    },
    {
        method: 'GET',
        path: '/:id/history',
        permission: 'logs.read',
        description: 'Ver historial de cambios del cliente',
        handler: createEntityHistoryHandler(ClientModel.modelName, 'id'),
        middlewares: [requireOwnCompanyClient]
    },
    {
        method: 'POST',
        path: '/',
        permission: 'clients.create',
        description: 'Crear nuevo cliente',
        handler: controller.create,
        middlewares: [logAction({ ...clientAudit, action: 'create', resource: 'clients', responseKey: 'newClient' })]
    },
    {
        method: 'PUT',
        path: '/:id',
        permission: 'clients.update',
        description: 'Actualizar cliente',
        handler: controller.update,
        middlewares: [logAction({ ...clientAudit, action: 'update', resource: 'clients', responseKey: 'client' })]
    },
    {
        method: 'PATCH',
        path: '/:id/activate',
        permission: 'clients.activate',
        description: 'Activar cliente',
        handler: controller.activate,
        middlewares: [logAction({ ...clientAudit, action: 'update', resource: 'clients', responseKey: 'client' })]
    },
    {
        method: 'PATCH',
        path: '/:id/deactivate',
        permission: 'clients.deactivate',
        description: 'Desactivar cliente',
        handler: controller.deactivate,
        middlewares: [logAction({ ...clientAudit, action: 'update', resource: 'clients', responseKey: 'client' })]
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

export const clientRoutes = routes;
export default router;
