import { http } from "./http";

export const clientsApi = {
  getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return http.request(`/clients${params ? `?${params}` : ""}`);
  },

  getById(id) {
    return http.request(`/clients/${id}`);
  },

  create(data) {
    return http.request("/clients", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update(id, data) {
    return http.request(`/clients/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  activate(id) {
    return http.request(`/clients/${id}/activate`, {
      method: "PATCH",
    });
  },

  deactivate(id) {
    return http.request(`/clients/${id}/deactivate`, {
      method: "PATCH",
    });
  },

  getHistory(id) {
    return http.request(`/clients/${id}/history`);
  },
};
