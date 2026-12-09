export class SaleDetail {
  constructor({
    id,
    sale,
    product,
    saleUnit,
    quantity,
    unitPrice,
    offer,
    discountType,
    discountValue,
    lineTotal,
  }) {
    this.id = id;
    this.sale = sale;
    this.product = product; // id de Product, o subdocumento poblado
    this.saleUnit = saleUnit; // snapshot de product.saleUnit al momento de la venta
    this.quantity = quantity;
    this.unitPrice = unitPrice; // snapshot del precio vigente (product-prices) al momento de la venta
    this.offer = offer; // id de ProductOffer aplicada automáticamente, o null
    this.discountType = discountType; // 'percentage' | 'fixed' | null — descuento MANUAL, nunca junto con `offer` (RN-PRE-001)
    this.discountValue = discountValue;
    this.lineTotal = lineTotal; // (unitPrice * quantity) - descuento de esta línea, con IVA incluido
  }
}
