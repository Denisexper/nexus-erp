import { http } from "./http";

export const inventoryApi = {
  getLots(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/inventory/lots${params ? `?${params}` : ""}`);
  },

  getLotById(id) {
    return http.request(`/inventory/lots/${id}`);
  },

  assignLotToLocation(id, data) {
    return http.request(`/inventory/lots/${id}/assign`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getMovements(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/inventory/movements${params ? `?${params}` : ""}`);
  },

  adjustLot(id, data) {
    return http.request(`/inventory/lots/${id}/adjust`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getLotLocations(id) {
    return http.request(`/inventory/lots/${id}/locations`);
  },

  getLocationStock(id) {
    return http.request(`/inventory/locations/${id}/stock`);
  },

  getVehicleStock(id) {
    return http.request(`/inventory/vehicles/${id}/stock`);
  },

  getCostAverages() {
    return http.request(`/inventory/cost-averages`);
  },
};
