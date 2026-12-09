import {
  InvalidSaleIdError,
  SaleNotFoundError,
  BranchNotFoundForSaleError,
  ClientNotFoundForSaleError,
  InactiveClientForSaleError,
  EmptySaleError,
  ProductNotFoundForSaleError,
  ProductWithoutPriceError,
  InvalidSaleQuantityError,
  DiscountNotAllowedOnOfferedProductError,
  InvalidLineDiscountValueError,
  SaleNotEditableError,
  InvalidSaleStatusTransitionError,
  InsufficientStockForSaleError,
} from '../../domain/errors.js';
import { streamSaleInvoicePdf } from '../reports/pdfSaleInvoiceReport.js';

const toDetailDTO = (detail) => ({
  _id: detail.id,
  id: detail.id,
  product: detail.product,
  saleUnit: detail.saleUnit,
  quantity: detail.quantity,
  unitPrice: detail.unitPrice,
  offer: detail.offer,
  discountType: detail.discountType,
  discountValue: detail.discountValue,
  lineTotal: detail.lineTotal,
});

const toSaleDTO = (sale) => ({
  _id: sale.id,
  id: sale.id,
  company: sale.company,
  branch: sale.branch,
  client: sale.client,
  documentType: sale.documentType,
  controlNumber: sale.controlNumber,
  status: sale.status,
  paymentMethod: sale.paymentMethod,
  subtotal: sale.subtotal,
  discountTotal: sale.discountTotal,
  taxTotal: sale.taxTotal,
  total: sale.total,
  createdBy: sale.createdBy,
  createdAt: sale.createdAt,
  updatedAt: sale.updatedAt,
  details: sale.details ? sale.details.map(toDetailDTO) : undefined,
});

export class SaleController {
  constructor({ listSales, getSaleById, createSale, updateSale, confirmSale, deliverSale, cancelSale, companyRepository }) {
    this.listSalesUseCase = listSales;
    this.getSaleByIdUseCase = getSaleById;
    this.createSaleUseCase = createSale;
    this.updateSaleUseCase = updateSale;
    this.confirmSaleUseCase = confirmSale;
    this.deliverSaleUseCase = deliverSale;
    this.cancelSaleUseCase = cancelSale;
    this.companyRepository = companyRepository;
  }

  #handleError(res, error, fallbackMsj) {
    if (error instanceof InvalidSaleIdError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleNotFoundError) return res.status(404).json({ msj: error.message });
    if (error instanceof BranchNotFoundForSaleError) return res.status(400).json({ msj: error.message });
    if (error instanceof ClientNotFoundForSaleError) return res.status(400).json({ msj: error.message });
    if (error instanceof InactiveClientForSaleError) return res.status(400).json({ msj: error.message });
    if (error instanceof EmptySaleError) return res.status(400).json({ msj: error.message });
    if (error instanceof ProductNotFoundForSaleError) return res.status(400).json({ msj: error.message });
    if (error instanceof ProductWithoutPriceError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidSaleQuantityError) return res.status(400).json({ msj: error.message });
    if (error instanceof DiscountNotAllowedOnOfferedProductError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidLineDiscountValueError) return res.status(400).json({ msj: error.message });
    if (error instanceof SaleNotEditableError) return res.status(400).json({ msj: error.message });
    if (error instanceof InvalidSaleStatusTransitionError) return res.status(400).json({ msj: error.message });
    if (error instanceof InsufficientStockForSaleError) return res.status(400).json({ msj: error.message });
    return res.status(500).json({ msj: fallbackMsj, error: error.message });
  }

  getAll = async (req, res) => {
    try {
      const { branch, client, status, page = 1, limit = 10 } = req.query;
      const result = await this.listSalesUseCase.execute({ companyId: req.user.companyId, branch, client, status, page, limit });

      res.status(200).json({
        msj: result.items.length === 0 ? 'lista de ventas vacia' : 'Ventas obtenidas correctamente',
        total: result.total,
        data: result.items.map(toSaleDTO),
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
      this.#handleError(res, error, 'Error obteniendo ventas');
    }
  };

  getOne = async (req, res) => {
    try {
      const sale = await this.getSaleByIdUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Venta encontrada', data: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error obteniendo venta');
    }
  };

  create = async (req, res) => {
    try {
      const { branch, client, paymentMethod, lines } = req.body;
      const sale = await this.createSaleUseCase.execute({
        company: req.user.companyId,
        branch,
        client,
        paymentMethod,
        lines,
        createdBy: req.user.id,
      });
      res.status(201).json({ msj: 'Venta creada exitosamente', newSale: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error creando venta');
    }
  };

  update = async (req, res) => {
    try {
      const { client, paymentMethod, lines } = req.body;
      const sale = await this.updateSaleUseCase.execute(req.params.id, { client, paymentMethod, lines }, req.user.companyId);
      res.status(200).json({ msj: 'Venta actualizada correctamente', sale: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error actualizando venta');
    }
  };

  confirm = async (req, res) => {
    try {
      const sale = await this.confirmSaleUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Venta confirmada correctamente', sale: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error al confirmar la venta');
    }
  };

  deliver = async (req, res) => {
    try {
      const sale = await this.deliverSaleUseCase.execute(req.params.id, req.user.companyId, req.user.id);
      res.status(200).json({ msj: 'Venta confirmada y entregada correctamente', sale: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error al entregar la venta');
    }
  };

  cancel = async (req, res) => {
    try {
      const sale = await this.cancelSaleUseCase.execute(req.params.id, req.user.companyId);
      res.status(200).json({ msj: 'Venta cancelada correctamente', sale: toSaleDTO(sale) });
    } catch (error) {
      this.#handleError(res, error, 'Error al cancelar la venta');
    }
  };

  getInvoicePdf = async (req, res) => {
    try {
      const sale = await this.getSaleByIdUseCase.execute(req.params.id, req.user.companyId);
      const company = await this.companyRepository.findById(req.user.companyId);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename=venta_${sale.controlNumber ?? sale.id}.pdf`);
      streamSaleInvoicePdf(sale, company, res);
    } catch (error) {
      this.#handleError(res, error, 'Error generando la factura');
    }
  };
}
