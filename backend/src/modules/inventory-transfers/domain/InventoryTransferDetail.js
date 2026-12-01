export class InventoryTransferDetail {
  constructor({
    id,
    inventoryTransfer,
    inventoryLot,
    product,
    sourceLocation,
    destinationLocation,
    quantityRequested,
    quantityDispatched,
    quantityReceived,
    unitCost,
    notes,
  }) {
    this.id = id;
    this.inventoryTransfer = inventoryTransfer;
    this.inventoryLot = inventoryLot;
    this.product = product; // denormalizado del lote, para no tener que poblar el lote solo para mostrar el producto
    this.sourceLocation = sourceLocation;
    this.destinationLocation = destinationLocation;
    this.quantityRequested = quantityRequested; // lo que se planea al crear (DRAFT)
    this.quantityDispatched = quantityDispatched; // null hasta despachar; puede ser menor a lo solicitado si no había suficiente stock
    this.quantityReceived = quantityReceived; // acumulado recibido hasta ahora (null hasta la primera recepción); puede recibirse en varias llamadas parciales
    this.unitCost = unitCost; // copiado de lot.unitCost al crear, de solo lectura (RN-INV-015: el traslado no recalcula costo)
    this.notes = notes;
  }
}
