import { http } from "./http";

export const saleReturnsApi = {
  getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/sale-returns${params ? `?${params}` : ""}`);
  },

  getById(id) {
    return http.request(`/sale-returns/${id}`);
  },

  create(data) {
    return http.request("/sale-returns", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  approve(id) {
    return http.request(`/sale-returns/${id}/approve`, { method: "PATCH" });
  },

  reject(id) {
    return http.request(`/sale-returns/${id}/reject`, { method: "PATCH" });
  },
};
