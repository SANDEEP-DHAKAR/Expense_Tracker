import api from "./axios";

export const setBudget = (data) => api.post("/budgets", data);
export const getBudget = (month) => api.get(`/budgets${month ? `?month=${month}` : ''}`);
export const getBudgetHistory = (params) => api.get("/budgets/history", { params });
export const getCategoryBudgets = (month) =>
  api.get(`/budgets/categories${month ? `?month=${month}` : ""}`);
export const setCategoryBudget = (data) => api.post("/budgets/categories", data);
export const deleteCategoryBudget = (id) =>
  api.delete(`/budgets/categories/${id}`);
