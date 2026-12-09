import {
  InvalidClientIdError,
  ClientNotFoundError,
  DuplicateClientDocumentError,
  MissingFiscalDataError,
  InvalidLocationError,
} from '../../domain/errors.js';

const toClientDTO = (client) => ({
  _id: client.id,
  id: client.id,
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
  isActive: client.isActive,
  createdAt: client.createdAt,
  updatedAt: client.updatedAt,
});

const pickDefinedFields = (body, keys) =>
  keys.reduce((changes, key) => {
    if (body[key] !== undefined) changes[key] = body[key];
    return changes;
  }, {});

// `company` no viene del body: siempre se fuerza desde req.user.companyId
// (ver create() más abajo), nunca se confía en lo que mande el cliente.
const CREATE_FIELDS = [
  'clientType', 'name', 'businessName', 'documentType', 'documentNumber',
  'nrc', 'economicActivity', 'email', 'phone', 'address',
  'department', 'municipality', 'district',
];
// `company` no es editable después de creado el cliente.
const UPDATE_FIELDS = CREATE_FIELDS;

export class ClientController {
  constructor({ listClients, getClientById, createClient, updateClient, activateClient, deactivateClient }) {
    this.listClientsUseCase = listClients;
    this.getClientByIdUseCase = getClientById;
    this.createClientUseCase = createClient;
    this.updateClientUseCase = updateClient;
    this.activateClientUseCase = activateClient;
    this.deactivateClientUseCase = deactivateClient;
  }

  #handleError(res, error, fallbackMsj) {
    if (error instanceof InvalidClientIdError) return res.status(400).json({ msj: error.message });
    if (error instanceof ClientNotFoundError) return res.status(404).json({ msj: error.message });
    if (error instanceof DuplicateClientDocumentError) return res.status(400).json({ msj: error.message });
    if (error instanceof MissingFiscalDataError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidLocationError) return res.status(400).json({ msj: error.message });
    return res.status(500).json({ msj: fallbackMsj, error: error.message });
  }

  getAll = async (req, res) => {
    try {
      const { search, clientType, isActive, page = 1, limit = 10 } = req.query;
      const result = await this.listClientsUseCase.execute({
        search,
        companyId: req.user.companyId,
        clientType,
        isActive,
        page,
        limit,
      });

      res.status(200).json({
        msj: result.items.length === 0 ? 'lista de clientes vacia' : 'Clientes obtenidos correctamente',
        total: result.total,
        data: result.items.map(toClientDTO),
        pagination: {
          currentPage: result.page,
          totalPages: result.totalPages,
          totalRecords: result.total,
          limit: result.limit,
          hasNextPage: result.page < result.totalPages,
          hasPrevPage: result.page > 1,
        },
      });
    } catch (error) {
      this.#handleError(res, error, 'Error obteniendo clientes');
    }
  };

  getOne = async (req, res) => {
    try {
      const client = await this.getClientByIdUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Cliente encontrado', data: toClientDTO(client) });
    } catch (error) {
      this.#handleError(res, error, 'Error obteniendo cliente');
    }
  };

  create = async (req, res) => {
    try {
      const data = pickDefinedFields(req.body, CREATE_FIELDS);
      const client = await this.createClientUseCase.execute({ ...data, company: req.user.companyId });
      res.status(201).json({ msj: 'Cliente creado exitosamente', newClient: toClientDTO(client) });
    } catch (error) {
      this.#handleError(res, error, 'Error creando cliente');
    }
  };

  update = async (req, res) => {
    try {
      const changes = pickDefinedFields(req.body, UPDATE_FIELDS);
      const client = await this.updateClientUseCase.execute(req.params.id, changes, req.user.companyId);
      res.status(200).json({ msj: 'Cliente actualizado correctamente', client: toClientDTO(client) });
    } catch (error) {
      this.#handleError(res, error, 'Error actualizando cliente');
    }
  };

  activate = async (req, res) => {
    try {
      const client = await this.activateClientUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Cliente activado correctamente', client: toClientDTO(client) });
    } catch (error) {
      this.#handleError(res, error, 'Error al activar el cliente');
    }
  };

  deactivate = async (req, res) => {
    try {
      const client = await this.deactivateClientUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Cliente desactivado correctamente', client: toClientDTO(client) });
    } catch (error) {
      this.#handleError(res, error, 'Error al desactivar el cliente');
    }
  };
}
