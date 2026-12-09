import { ProductNotFoundForPriceError, InvalidPriceError, MissingCostAverageForMarginError } from '../../domain/errors.js';

const toProductDTO = (product) => ({
  _id: product.id,
  id: product.id,
  name: product.name,
  internalCode: product.internalCode,
  sku: product.sku,
  saleUnit: product.saleUnit,
});

const toPriceDTO = (price) =>
  price && {
    _id: price.id,
    id: price.id,
    product: price.product,
    price: price.price,
    marginPercent: price.marginPercent,
    validFrom: price.validFrom,
    validTo: price.validTo,
    createdAt: price.createdAt,
  };

const toRowDTO = (row) => ({
  product: toProductDTO(row.product),
  currentPrice: toPriceDTO(row.currentPrice),
  averageUnitCost: row.averageUnitCost,
});

export class ProductPriceController {
  constructor({ listProductPrices, listProductPriceHistory, setProductPrice }) {
    this.listProductPricesUseCase = listProductPrices;
    this.listProductPriceHistoryUseCase = listProductPriceHistory;
    this.setProductPriceUseCase = setProductPrice;
  }

  #handleError(res, error, fallbackMsj) {
    if (error instanceof ProductNotFoundForPriceError) return res.status(404).json({ msj: error.message });
    if (error instanceof InvalidPriceError) return res.status(400).json({ msj: error.message });
    if (error instanceof MissingCostAverageForMarginError) return res.status(400).json({ msj: error.message });
    return res.status(500).json({ msj: fallbackMsj, error: error.message });
  }

  getAll = async (req, res) => {
    try {
      const { search, page = 1, limit = 10 } = req.query;
      const result = await this.listProductPricesUseCase.execute({ search, companyId: req.user.companyId, page, limit });

      res.status(200).json({
        msj: result.items.length === 0 ? 'lista de precios vacia' : 'Precios obtenidos correctamente',
        total: result.total,
        data: result.items.map(toRowDTO),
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
      this.#handleError(res, error, 'Error obteniendo precios');
    }
  };

  getHistory = async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const result = await this.listProductPriceHistoryUseCase.execute({
        product: req.params.productId,
        companyId: req.user.companyId,
        page,
        limit,
      });

      res.status(200).json({
        msj: result.items.length === 0 ? 'sin historial de precios' : 'Historial obtenido correctamente',
        total: result.total,
        data: result.items.map(toPriceDTO),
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
      this.#handleError(res, error, 'Error obteniendo historial de precios');
    }
  };

  setPrice = async (req, res) => {
    try {
      const { price, marginPercent } = req.body;
      const result = await this.setProductPriceUseCase.execute({
        company: req.user.companyId,
        product: req.params.productId,
        price,
        marginPercent,
      });
      res.status(200).json({ msj: 'Precio actualizado correctamente', newPrice: toPriceDTO(result) });
    } catch (error) {
      this.#handleError(res, error, 'Error actualizando precio');
    }
  };
}
