import {
  InvalidSaleReturnIdError,
  SaleReturnNotFoundError,
  SaleNotFoundForReturnError,
  SaleNotDeliveredForReturnError,
  SaleDetailNotFoundForReturnError,
  InvalidReturnQuantityError,
  ReturnQuantityExceedsSoldError,
  ReturnReasonRequiredError,
  LotNotFoundForReturnError,
  ProductMismatchForReturnError,
  LocationNotFoundForReturnError,
  InactiveLocationForReturnError,
  LocationNotInSaleBranchError,
  SaleReturnNotPendingError,
} from '../../domain/errors.js';

const toSaleReturnDTO = (saleReturn) => ({
  _id: saleReturn.id,
  id: saleReturn.id,
  company: saleReturn.company,
  sale: saleReturn.sale,
  saleDetail: saleReturn.saleDetail,
  product: saleReturn.product,
  quantity: saleReturn.quantity,
  lot: saleReturn.lot,
  location: saleReturn.location,
  reason: saleReturn.reason,
  status: saleReturn.status,
  refundAmount: saleReturn.refundAmount,
  approvedBy: saleReturn.approvedBy,
  createdBy: saleReturn.createdBy,
  createdAt: saleReturn.createdAt,
  updatedAt: saleReturn.updatedAt,
});

export class SaleReturnController {
  constructor({ listSaleReturns, getSaleReturnById, createSaleReturn, approveSaleReturn, rejectSaleReturn }) {
    this.listSaleReturnsUseCase = listSaleReturns;
    this.getSaleReturnByIdUseCase = getSaleReturnById;
    this.createSaleReturnUseCase = createSaleReturn;
    this.approveSaleReturnUseCase = approveSaleReturn;
    this.rejectSaleReturnUseCase = rejectSaleReturn;
  }

  #handleError(res, error, fallbackMsj) {
    if (error instanceof InvalidSaleReturnIdError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleReturnNotFoundError) return res.status(404).json({ msj: error.message });
    if (error instanceof SaleNotFoundForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleNotDeliveredForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleDetailNotFoundForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidReturnQuantityError) return res.status(400).json({ msj: error.message });
    if (error instanceof ReturnQuantityExceedsSoldError) return res.status(400).json({ msj: error.message });
    if (error instanceof ReturnReasonRequiredError) return res.status(400).json({ msj: error.message });
    if (error instanceof LotNotFoundForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof ProductMismatchForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof LocationNotFoundForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof InactiveLocationForReturnError) return res.status(400).json({ msj: error.message });
    if (error instanceof LocationNotInSaleBranchError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleReturnNotPendingError) return res.status(400).json({ msj: error.message });
    return res.status(500).json({ msj: fallbackMsj, error: error.message });
  }

  getAll = async (req, res) => {
    try {
      const { sale, status, page = 1, limit = 10 } = req.query;
      const result = await this.listSaleReturnsUseCase.execute({ companyId: req.user.companyId, sale, status, page, limit });

      res.status(200).json({
        msj: result.items.length === 0 ? 'lista de devoluciones vacia' : 'Devoluciones obtenidas correctamente',
        total: result.total,
        data: result.items.map(toSaleReturnDTO),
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
      this.#handleError(res, error, 'Error obteniendo devoluciones');
    }
  };

  getOne = async (req, res) => {
    try {
      const saleReturn = await this.getSaleReturnByIdUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Devolución encontrada', data: toSaleReturnDTO(saleReturn) });
    } catch (error) {
      this.#handleError(res, error, 'Error obteniendo devolución');
    }
  };

  create = async (req, res) => {
    try {
      const { sale, saleDetail, quantity, lot, location, reason } = req.body;
      const saleReturn = await this.createSaleReturnUseCase.execute({
        company: req.user.companyId,
        sale,
        saleDetail,
        quantity,
        lot,
        location,
        reason,
        createdBy: req.user.id,
      });
      res.status(201).json({ msj: 'Devolución solicitada correctamente', newSaleReturn: toSaleReturnDTO(saleReturn) });
    } catch (error) {
      this.#handleError(res, error, 'Error creando la devolución');
    }
  };

  approve = async (req, res) => {
    try {
      const saleReturn = await this.approveSaleReturnUseCase.execute(req.params.id, req.user.companyId, req.user.id);
      res.status(200).json({ msj: 'Devolución aprobada: inventario reingresado', saleReturn: toSaleReturnDTO(saleReturn) });
    } catch (error) {
      this.#handleError(res, error, 'Error aprobando la devolución');
    }
  };

  reject = async (req, res) => {
    try {
      const saleReturn = await this.rejectSaleReturnUseCase.execute(req.params.id, req.user.companyId, req.user.id);
      res.status(200).json({ msj: 'Devolución rechazada', saleReturn: toSaleReturnDTO(saleReturn) });
    } catch (error) {
      this.#handleError(res, error, 'Error rechazando la devolución');
    }
  };
}
