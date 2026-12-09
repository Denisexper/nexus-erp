import { http } from "./http";

export const salesApi = {
  getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/sales${params ? `?${params}` : ""}`);
  },

  getById(id) {
    return http.request(`/sales/${id}`);
  },

  create(data) {
    return http.request("/sales", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update(id, data) {
    return http.request(`/sales/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  confirm(id) {
    return http.request(`/sales/${id}/confirm`, { method: "PATCH" });
  },

  deliver(id) {
    return http.request(`/sales/${id}/deliver`, { method: "PATCH" });
  },

  cancel(id) {
    return http.request(`/sales/${id}/cancel`, { method: "PATCH" });
  },

  getInvoicePdf(id) {
    return http.requestBlob(`/sales/${id}/invoice`);
  },
};
