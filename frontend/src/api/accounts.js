import api from "./axios";

export const getAccounts = () => api.get("/accounts");

export const createAccount = (data) => api.post("/accounts", data);

export const seedStarterAccounts = () => api.post("/accounts/starter");

export const updateAccount = (id, data) => api.put(`/accounts/${id}`, data);

export const setDefaultAccount = (id) => api.patch(`/accounts/${id}/default`);

export const deleteAccount = (id) => api.delete(`/accounts/${id}`);

export const createTransfer = (data) => api.post("/accounts/transfers", data);

export const deleteTransfer = (id) => api.delete(`/accounts/transfers/${id}`);
