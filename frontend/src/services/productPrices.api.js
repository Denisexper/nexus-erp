import { http } from "./http";

export const productPricesApi = {
  getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/product-prices${params ? `?${params}` : ""}`);
  },

  getHistory(productId, filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/product-prices/${productId}/history${params ? `?${params}` : ""}`);
  },

  setPrice(productId, data) {
    return http.request(`/product-prices/${productId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
};
