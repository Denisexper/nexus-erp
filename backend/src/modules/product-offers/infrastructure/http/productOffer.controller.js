import {
  InvalidProductOfferIdError,
  ProductOfferNotFoundError,
  BranchNotFoundForOfferError,
  ProductNotFoundForOfferError,
  InvalidDiscountValueError,
  InvalidDateRangeError,
} from '../../domain/errors.js';

const toOfferDTO = (offer) => ({
  _id: offer.id,
  id: offer.id,
  company: offer.company,
  branch: offer.branch,
  product: offer.product,
  discountType: offer.discountType,
  discountValue: offer.discountValue,
  startDate: offer.startDate,
  endDate: offer.endDate,
  isActive: offer.isActive,
  createdAt: offer.createdAt,
  updatedAt: offer.updatedAt,
});

const pickDefinedFields = (body, keys) =>
  keys.reduce((changes, key) => {
    if (body[key] !== undefined) changes[key] = body[key];
    return changes;
  }, {});

// `company` no viene del body: siempre se fuerza desde req.user.companyId.
const CREATE_FIELDS = ['branch', 'product', 'discountType', 'discountValue', 'startDate', 'endDate'];
const UPDATE_FIELDS = CREATE_FIELDS;

export class ProductOfferController {
  constructor({ listProductOffers, getProductOfferById, createProductOffer, updateProductOffer, deactivateProductOffer }) {
    this.listProductOffersUseCase = listProductOffers;
    this.getProductOfferByIdUseCase = getProductOfferById;
    this.createProductOfferUseCase = createProductOffer;
    this.updateProductOfferUseCase = updateProductOffer;
    this.deactivateProductOfferUseCase = deactivateProductOffer;
  }

  #handleError(res, error, fallbackMsj) {
    if (error instanceof InvalidProductOfferIdError) return res.status(400).json({ msj: error.message });
    if (error instanceof ProductOfferNotFoundError) return res.status(404).json({ msj: error.message });
    if (error instanceof BranchNotFoundForOfferError) return res.status(400).json({ msj: error.message });
    if (error instanceof ProductNotFoundForOfferError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidDiscountValueError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidDateRangeError) return res.status(400).json({ msj: error.message });
    return res.status(500).json({ msj: fallbackMsj, error: error.message });
  }

  getAll = async (req, res) => {
    try {
      const { branch, product, isActive, page = 1, limit = 10 } = req.query;
      const result = await this.listProductOffersUseCase.execute({
        companyId: req.user.companyId,
        branch,
        product,
        isActive,
        page,
        limit,
      });

      res.status(200).json({
        msj: result.items.length === 0 ? 'lista de ofertas vacia' : 'Ofertas obtenidas correctamente',
        total: result.total,
        data: result.items.map(toOfferDTO),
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
      this.#handleError(res, error, 'Error obteniendo ofertas');
    }
  };

  getOne = async (req, res) => {
    try {
      const offer = await this.getProductOfferByIdUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Oferta encontrada', data: toOfferDTO(offer) });
    } catch (error) {
      this.#handleError(res, error, 'Error obteniendo oferta');
    }
  };

  create = async (req, res) => {
    try {
      const data = pickDefinedFields(req.body, CREATE_FIELDS);
      const offer = await this.createProductOfferUseCase.execute({ ...data, company: req.user.companyId });
      res.status(201).json({ msj: 'Oferta creada exitosamente', newOffer: toOfferDTO(offer) });
    } catch (error) {
      this.#handleError(res, error, 'Error creando oferta');
    }
  };

  update = async (req, res) => {
    try {
      const changes = pickDefinedFields(req.body, UPDATE_FIELDS);
      const offer = await this.updateProductOfferUseCase.execute(req.params.id, changes, req.user.companyId);
      res.status(200).json({ msj: 'Oferta actualizada correctamente', offer: toOfferDTO(offer) });
    } catch (error) {
      this.#handleError(res, error, 'Error actualizando oferta');
    }
  };

  deactivate = async (req, res) => {
    try {
      const offer = await this.deactivateProductOfferUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Oferta desactivada correctamente', offer: toOfferDTO(offer) });
    } catch (error) {
      this.#handleError(res, error, 'Error al desactivar la oferta');
    }
  };
}
