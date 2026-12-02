import { VehicleNotFoundForInventoryError } from '../../domain/errors.js';
import { resolveEmployeeIdsForCompany } from '#shared/lib/tenantScope.js';

// ERS v1.1 6.9.22 — Fase 5: mercancía en tránsito de un vehículo (lote +
// producto + cantidad), mismo propósito que GetLocationStockDetailUseCase
// pero sobre la ubicación de vehículo en vez de una física. El scoping por
// company lo hace vehicleRepository.findById (vehicle -> employee -> branch
// -> company), mismo patrón que getLocationStockDetail con locationRepository.
export class GetVehicleStockDetailUseCase {
  constructor(inventoryRepository, vehicleRepository, branchRepository, employeeRepository) {
    this.inventoryRepository = inventoryRepository;
    this.vehicleRepository = vehicleRepository;
    this.branchRepository = branchRepository;
    this.employeeRepository = employeeRepository;
  }

  async execute(vehicleId, companyId) {
    const employeeIds = await resolveEmployeeIdsForCompany(companyId, this.branchRepository, this.employeeRepository);
    const vehicle = await this.vehicleRepository.findById(vehicleId, employeeIds);
    if (!vehicle) throw new VehicleNotFoundForInventoryError();

    return this.inventoryRepository.findLotDetailsByVehicle(vehicleId);
  }
}
