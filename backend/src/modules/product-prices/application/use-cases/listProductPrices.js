// Tabla principal de "Fijar precio": recorre el catálogo de productos (no
// la colección de precios) para que un producto sin precio todavía también
// aparezca en la lista, con precio/margen/costo en null.
export class ListProductPricesUseCase {
  constructor(productRepository, productPriceRepository, inventoryRepository) {
    this.productRepository = productRepository;
    this.productPriceRepository = productPriceRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute({ search, companyId, page = 1, limit = 10 } = {}) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 10;

    const { items: products, total } = await this.productRepository.findAll({
      search,
      company: companyId,
      isActive: true,
      page: pageNum,
      limit: limitNum,
    });

    const productIds = products.map((p) => p.id);
    const [currentPrices, costAverages] = await Promise.all([
      this.productPriceRepository.findCurrentByProducts(productIds, companyId),
      this.inventoryRepository.findCostAveragesWithReconciliation(companyId),
    ]);

    const priceByProduct = new Map(currentPrices.map((p) => [String(p.product), p]));
    const costByProduct = new Map(costAverages.map((a) => [String(a.product?._id || a.product), a.averageUnitCost]));

    const items = products.map((product) => ({
      product,
      currentPrice: priceByProduct.get(String(product.id)) || null,
      averageUnitCost: costByProduct.get(String(product.id)) ?? null,
    }));

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  }
}
