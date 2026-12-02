// ERS v1.1 6.9.16/RN-INV-018 — Fase 5: consulta de costo promedio vigente y
// valor total del inventario por producto. inventory_cost_averages existe
// desde la Fase 1 del módulo pero nunca se leyó — solo se escribía al
// recibir/ajustar/trasladar — este es su primer punto de lectura.
export class ListCostAveragesUseCase {
  constructor(inventoryRepository) {
    this.inventoryRepository = inventoryRepository;
  }

  async execute(companyId) {
    return this.inventoryRepository.findCostAveragesWithReconciliation(companyId);
  }
}
