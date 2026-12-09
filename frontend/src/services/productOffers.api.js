import { http } from "./http";

export const productOffersApi = {
  getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/product-offers${params ? `?${params}` : ""}`);
  },

  getById(id) {
    return http.request(`/product-offers/${id}`);
  },

  create(data) {
    return http.request("/product-offers", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update(id, data) {
    return http.request(`/product-offers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  deactivate(id) {
    return http.request(`/product-offers/${id}/deactivate`, {
      method: "PATCH",
    });
  },
};
