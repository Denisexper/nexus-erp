import { SaleReturn } from '../../domain/SaleReturn.js';
import {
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
} from '../../domain/errors.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Devolución sobre una venta ENTREGADA (ERS v1.1 §6.9.14): solo queda
// registrada como pendiente acá — el reingreso real de inventario pasa en
// approveSaleReturn.js. No modifica el Sale/SaleDetail originales.
//
// Alcance (decisión deliberada, no una limitación olvidada): `quantity` es
// a la vez lo que se devuelve y lo que se reingresa — se asume que todo lo
// devuelto está en condición de reventa. Un esquema con "devuelto pero no
// apto para reingreso" (ej. producto dañado) queda fuera de esta fase.
export class CreateSaleReturnUseCase {
  constructor(saleReturnRepository, saleRepository, inventoryRepository, locationRepository, branchRepository, warehouseRepository) {
    this.saleReturnRepository = saleReturnRepository;
    this.saleRepository = saleRepository;
    this.inventoryRepository = inventoryRepository;
    this.locationRepository = locationRepository;
    this.branchRepository = branchRepository;
    this.warehouseRepository = warehouseRepository;
  }

  async execute({ company, sale: saleId, saleDetail: saleDetailId, quantity, lot: lotId, location, reason, createdBy }) {
    const sale = await this.saleRepository.findById(saleId, company);
    if (!sale) throw new SaleNotFoundForReturnError();
    if (sale.status !== 'delivered') throw new SaleNotDeliveredForReturnError();

    const detail = (sale.details || []).find((d) => d.id === saleDetailId);
    if (!detail) throw new SaleDetailNotFoundForReturnError();

    const qty = Number(quantity);
    if (!qty || qty <= 0) throw new InvalidReturnQuantityError();
    if (!reason) throw new ReturnReasonRequiredError();

    const claimed = await this.saleReturnRepository.sumClaimedQuantityForDetail(saleDetailId);
    if (qty > detail.quantity - claimed + 0.0001) throw new ReturnQuantityExceedsSoldError();

    const productId = detail.product?._id || detail.product;

    const lot = await this.inventoryRepository.findLotById(lotId, company);
    if (!lot) throw new LotNotFoundForReturnError();
    if (String(lot.product?._id || lot.product) !== String(productId)) throw new ProductMismatchForReturnError();

    const branchId = sale.branch?.id || sale.branch?._id || sale.branch;
    const warehouses = await this.warehouseRepository.findAll({ branch: branchId, limit: 10000 });
    const warehouseIds = warehouses.items.map((w) => w.id);

    const locationDoc = await this.locationRepository.findById(location, warehouseIds);
    if (!locationDoc) {
        // Puede existir en la empresa pero en otra sucursal, o no existir del todo.
        const anywhereInCompany = await this.locationRepository.findById(location);
        if (anywhereInCompany) throw new LocationNotInSaleBranchError();
        throw new LocationNotFoundForReturnError();
    }
    if (!locationDoc.isActive) throw new InactiveLocationForReturnError();

    const effectiveUnitPrice = detail.lineTotal / detail.quantity;
    const refundAmount = round2(qty * effectiveUnitPrice);

    const saleReturn = new SaleReturn({
      company,
      sale: saleId,
      saleDetail: saleDetailId,
      product: productId,
      quantity: qty,
      lot: lotId,
      location,
      reason,
      refundAmount,
      createdBy,
    });

    return this.saleReturnRepository.create(saleReturn);
  }
}
