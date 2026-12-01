import {
  InventoryTransferNotFoundError,
  InvalidTransferStatusTransitionError,
  InsufficientQuantityAtSourceError,
  VehicleRequiredForDispatchError,
  DriverRequiredForDispatchError,
  VehicleNotFoundForTransferError,
  InactiveVehicleForTransferError,
  DriverNotFoundForTransferError,
  InactiveDriverForTransferError,
  VehicleAlreadyInActiveTransferError,
  InvalidDispatchedQuantityError,
} from '../../domain/errors.js';
import { resolveBranchIdsForCompany, resolveEmployeeIdsForCompany } from '#shared/lib/tenantScope.js';

// AUTHORIZED -> IN_TRANSIT (ERS v1.1 6.9.19, RN-INV-008/009). A diferencia de
// v1.0, aquí SÍ se escribe movimiento real: origen OUT + vehículo IN por
// cada línea, con la cantidad que de verdad se despacha (quantityDispatched,
// decidida ahora — puede ser menor a quantityRequested si ya no hay
// suficiente stock). Vehículo y conductor se asignan en este mismo paso
// (decisión de alcance: combinarlo con despachar en vez de un paso aparte).
export class DispatchTransferUseCase {
  constructor(inventoryTransferRepository, inventoryRepository, vehicleRepository, employeeRepository, branchRepository) {
    this.inventoryTransferRepository = inventoryTransferRepository;
    this.inventoryRepository = inventoryRepository;
    this.vehicleRepository = vehicleRepository;
    this.employeeRepository = employeeRepository;
    this.branchRepository = branchRepository;
  }

  async execute(transferId, { vehicle, driverEmployee, dispatches = [] }, company, user) {
    const transfer = await this.inventoryTransferRepository.findById(transferId, company);
    if (!transfer) throw new InventoryTransferNotFoundError();
    if (transfer.status !== 'authorized') throw new InvalidTransferStatusTransitionError(transfer.status, 'in_transit');

    if (!vehicle) throw new VehicleRequiredForDispatchError();
    if (!driverEmployee) throw new DriverRequiredForDispatchError();

    const branchIds = await resolveBranchIdsForCompany(company, this.branchRepository);
    const employeeIds = await resolveEmployeeIdsForCompany(company, this.branchRepository, this.employeeRepository);

    const vehicleDoc = await this.vehicleRepository.findById(vehicle, employeeIds);
    if (!vehicleDoc) throw new VehicleNotFoundForTransferError();
    if (!vehicleDoc.isActive) throw new InactiveVehicleForTransferError();

    const driverDoc = await this.employeeRepository.findById(driverEmployee, branchIds);
    if (!driverDoc) throw new DriverNotFoundForTransferError();
    if (!driverDoc.isActive) throw new InactiveDriverForTransferError();

    const activeTransfer = await this.inventoryTransferRepository.findActiveByVehicle(vehicle, transfer.id);
    if (activeTransfer) throw new VehicleAlreadyInActiveTransferError();

    const sourceWarehouseId = transfer.sourceWarehouse?._id || transfer.sourceWarehouse;
    const dispatchByDetailId = new Map(dispatches.map((d) => [String(d.detailId), d.quantityDispatched]));

    const vehicleInventoryLocation = await this.inventoryRepository.resolveInventoryLocationId({ vehicle });

    for (const detail of transfer.details) {
      const quantityDispatched = dispatchByDetailId.has(detail.id)
        ? Number(dispatchByDetailId.get(detail.id))
        : detail.quantityRequested;
      if (!(quantityDispatched > 0) || quantityDispatched > detail.quantityRequested + 0.0001) {
        throw new InvalidDispatchedQuantityError();
      }

      const lotId = detail.inventoryLot?._id || detail.inventoryLot;
      const sourceLocationId = detail.sourceLocation?._id || detail.sourceLocation;
      const available = await this.inventoryRepository.getLotQuantityAtLocation(lotId, sourceLocationId);
      if (quantityDispatched > available + 0.0001) throw new InsufficientQuantityAtSourceError();

      const fullLot = await this.inventoryRepository.findLotById(lotId, company);
      const sourceInventoryLocation = await this.inventoryRepository.resolveInventoryLocationId({ location: sourceLocationId });

      await this.inventoryRepository.recordTransferLeg({
        lot: fullLot,
        warehouse: sourceWarehouseId,
        fromInventoryLocation: sourceInventoryLocation,
        toInventoryLocation: vehicleInventoryLocation,
        quantity: quantityDispatched,
        company,
        user,
        referenceId: transfer.id,
      });

      await this.inventoryTransferRepository.updateDetailDispatched(detail.id, quantityDispatched);
    }

    return this.inventoryTransferRepository.updateStatus(transfer.id, {
      status: 'in_transit',
      vehicle,
      driverEmployee,
      dispatchedAt: new Date(),
    });
  }
}
