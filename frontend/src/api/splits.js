import api from "./axios";

export const getSplitsOverview = () => api.get("/splits");

export const createSplitContact = (data) => api.post("/splits/contacts", data);

export const updateSplitContact = (id, data) =>
  api.put(`/splits/contacts/${id}`, data);

export const deleteSplitContact = (id) => api.delete(`/splits/contacts/${id}`);

export const markSplitContactReminded = (id) =>
  api.post(`/splits/contacts/${id}/reminded`);

export const createSplitBill = (data) => api.post("/splits/bills", data);

export const deleteSplitBill = (id) => api.delete(`/splits/bills/${id}`);

export const createSplitSettlement = (data) =>
  api.post("/splits/settlements", data);

export const deleteSplitSettlement = (id) =>
  api.delete(`/splits/settlements/${id}`);
