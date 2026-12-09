export class Sale {
  constructor({
    id,
    company,
    branch,
    client,
    documentType,
    controlNumber,
    status,
    paymentMethod,
    subtotal,
    discountTotal,
    taxTotal,
    total,
    createdBy,
    createdAt,
    updatedAt,
    details,
  }) {
    this.id = id;
    this.company = company; // id de Company
    this.branch = branch; // id de Branch, o subdocumento poblado — la venta se asocia a la sucursal que la realiza (ERS v1.1 §6.9.14)
    this.client = client; // id de Client, o subdocumento poblado, o null (consumidor final de mostrador)
    this.documentType = documentType; // 'factura' | 'ccf' — derivado de client.clientType, 'factura' si no hay cliente
    this.controlNumber = controlNumber; // numeración secuencial interna por sucursal; null mientras es solo cotización
    this.status = status; // 'quote' | 'confirmed' | 'delivered' | 'cancelled'
    this.paymentMethod = paymentMethod; // 'cash' | 'credit_card' | 'debit_card' | 'transfer' — solo se marca, no se procesa pago real
    this.subtotal = subtotal; // monto gravado (sin IVA)
    this.discountTotal = discountTotal; // suma de descuentos de línea (manuales + ofertas), informativo
    this.taxTotal = taxTotal; // IVA (13%), ya incluido en `total`
    this.total = total; // total con IVA incluido, lo que el cliente paga
    this.createdBy = createdBy;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.details = details; // SaleDetail[], cuando se carga completa
  }
}
