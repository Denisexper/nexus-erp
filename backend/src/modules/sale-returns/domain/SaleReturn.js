export class SaleReturn {
  constructor({
    id,
    company,
    sale,
    saleDetail,
    product,
    quantity,
    lot,
    location,
    reason,
    status,
    refundAmount,
    approvedBy,
    createdBy,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.company = company; // id de Company
    this.sale = sale; // id de Sale, o subdocumento poblado — la venta entregada que se está devolviendo
    this.saleDetail = saleDetail; // id de SaleDetail, o subdocumento poblado — la línea específica
    this.product = product; // id de Product, o subdocumento poblado — denormalizado para no depender de populate anidado
    this.quantity = quantity; // cantidad devuelta Y apta para reingreso (ver nota de alcance en createSaleReturn.js)
    this.lot = lot; // id de InventoryLot al que reingresa, o subdocumento poblado — elegido por quien procesa la devolución
    this.location = location; // id de Location (dentro de la sucursal de la venta), o subdocumento poblado
    this.reason = reason;
    this.status = status; // 'pending' | 'approved' | 'rejected'
    this.refundAmount = refundAmount; // informativo: quantity * unitPrice de la línea original, no se procesa pago real
    this.approvedBy = approvedBy; // quién aprobó o rechazó
    this.createdBy = createdBy;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
