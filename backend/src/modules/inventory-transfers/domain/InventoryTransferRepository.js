export class InventoryTransferRepository {
  async findAll(_criteria) {
    throw new Error('InventoryTransferRepository.findAll no implementado');
  }

  async findById(_id, _companyId) {
    throw new Error('InventoryTransferRepository.findById no implementado');
  }

  async getNextCode(_companyId) {
    throw new Error('InventoryTransferRepository.getNextCode no implementado');
  }

  // Crea cabecera + líneas en una sola operación (igual criterio que
  // purchase-quotations: sin transacción, es solo planificación, todavía no
  // mueve stock).
  async create(_data) {
    throw new Error('InventoryTransferRepository.create no implementado');
  }

  async updateStatus(_id, _changes) {
    throw new Error('InventoryTransferRepository.updateStatus no implementado');
  }

  // Fija la cantidad despachada de una línea (decidida al despachar, puede
  // ser menor a quantityRequested si no había suficiente stock).
  async updateDetailDispatched(_detailId, _quantityDispatched) {
    throw new Error('InventoryTransferRepository.updateDetailDispatched no implementado');
  }

  // Suma `delta` a lo ya recibido de una línea (la recepción puede llegar en
  // varias llamadas parciales — RN-INV-008 "las recepciones parciales
  // conservarán el saldo pendiente en el vehículo").
  async incrementDetailReceived(_detailId, _delta) {
    throw new Error('InventoryTransferRepository.incrementDetailReceived no implementado');
  }

  // RN-INV-009: busca un traslado activo (despachado, no cerrado) que ya
  // tenga asignado este vehículo, para impedir asignarlo dos veces.
  async findActiveByVehicle(_vehicleId, _excludeTransferId) {
    throw new Error('InventoryTransferRepository.findActiveByVehicle no implementado');
  }
}
