import api from "./axios";

// 📥 Get all expenses
export const getExpenses = (params = {}) => api.get("/expenses", { params });

// 📤 Export expenses
export const exportExpenses = (params = {}) =>
  api.get("/expenses/export", {
    params,
    responseType: "blob",
  });

// ➕ Add expense
export const addExpense = (data) => api.post("/expenses", data);

// ✏️ Update expense
export const updateExpense = (id, data) =>
  api.put(`/expenses/${id}`, data);

// ❌ Delete
export const deleteExpense = (id) => api.delete(`/expenses/${id}`);

// 🗑️ Bulk delete
export const bulkDeleteExpenses = (ids) =>
  api.post("/expenses/bulk-delete", { ids });

// 🔍 Check CSV import duplicates
export const checkImportExpenses = (rows) =>
  api.post("/expenses/import/check", { rows });

// 📥 Bulk import expenses
export const importExpenses = (data) =>
  api.post("/expenses/import", data);

// 📄 Get receipt attached to an expense
export const getExpenseReceipt = (id) =>
  api.get(`/expenses/${id}/receipt`);

// 📎 Upload or replace receipt on an expense
export const uploadExpenseReceipt = (id, data) =>
  api.post(`/expenses/${id}/receipt`, data);

// 🗑️ Delete receipt on an expense
export const deleteExpenseReceipt = (id) =>
  api.delete(`/expenses/${id}/receipt`);