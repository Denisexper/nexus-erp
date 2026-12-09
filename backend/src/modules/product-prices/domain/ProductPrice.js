export class ProductPrice {
  constructor({
    id,
    company,
    product,
    price,
    marginPercent,
    validFrom,
    validTo,
    createdAt,
  }) {
    this.id = id;
    this.company = company; // id de Company
    this.product = product; // id de Product, o subdocumento poblado
    this.price = price; // precio de venta general de la empresa (igual para todas las sucursales)
    this.marginPercent = marginPercent; // % sobre el costo promedio al momento de fijar el precio (informativo, no se recalcula solo)
    this.validFrom = validFrom;
    this.validTo = validTo; // null = precio vigente
    this.createdAt = createdAt;
  }
}
