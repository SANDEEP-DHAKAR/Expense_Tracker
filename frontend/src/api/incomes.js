import api from "./axios";

export const getIncomes = (params = {}) => api.get("/incomes", { params });

export const getIncomeSummary = () => api.get("/incomes/summary");

export const exportIncomes = (params = {}) =>
  api.get("/incomes/export", {
    params,
    responseType: "blob",
  });

export const addIncome = (data) => api.post("/incomes", data);

export const updateIncome = (id, data) => api.put(`/incomes/${id}`, data);

export const deleteIncome = (id) => api.delete(`/incomes/${id}`);
