import { VehicleLocationRepository } from '../../domain/VehicleLocationRepository.js';
import { VehicleLocation } from '../../domain/VehicleLocation.js';
import { VehicleLocationModel } from './vehicleLocationMongooseModel.js';

const toDomain = (doc) =>
    doc
        ? new VehicleLocation({
              id: doc._id.toString(),
              vehicle: doc.vehicle,
              warehouse: doc.warehouse,
              isActive: doc.isActive,
              createdAt: doc.createdAt,
              updatedAt: doc.updatedAt,
          })
        : null;

export class MongoVehicleLocationRepository extends VehicleLocationRepository {
    async findByVehicle(vehicleId) {
        const doc = await VehicleLocationModel.findOne({ vehicle: vehicleId });
        return toDomain(doc);
    }

    async create(vehicleLocation) {
        const doc = await VehicleLocationModel.create({
            vehicle: vehicleLocation.vehicle,
            warehouse: vehicleLocation.warehouse,
        });
        return toDomain(doc);
    }
}
