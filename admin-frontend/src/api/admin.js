import api from "./client";

export const getAdminDashboard = () => api.get("/admin/dashboard");
export const getAdminUsers = () => api.get("/admin/users");
export const getAdminUserDetails = (userId) => api.get(`/admin/users/${userId}`);
export const updateAdminUserStatus = (userId, isSuspended) =>
  api.patch(`/admin/users/${userId}/status`, { isSuspended });
export const getAdminExpenses = () => api.get("/admin/expenses");

export const getAdminCategories = () => api.get("/admin/categories");
export const createAdminCategory = (data) => api.post("/admin/categories", data);
export const updateAdminCategory = (id, data) => api.put(`/admin/categories/${id}`, data);
export const deleteAdminCategory = (id) => api.delete(`/admin/categories/${id}`);

export const getAdminBroadcasts = () => api.get("/admin/broadcasts");
export const sendAdminBroadcast = (data) => api.post("/admin/broadcasts", data);
