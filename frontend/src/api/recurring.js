import api from "./axios";

export const getRecurringExpenses = () => api.get("/recurring");

export const createRecurringExpense = (data) => api.post("/recurring", data);

export const updateRecurringExpense = (id, data) =>
  api.put(`/recurring/${id}`, data);

export const toggleRecurringExpense = (id) =>
  api.patch(`/recurring/${id}/toggle`);

export const payRecurringNow = (id) => api.post(`/recurring/${id}/pay-now`);

export const skipRecurringCycle = (id) => api.post(`/recurring/${id}/skip`);

export const syncDueRecurring = () => api.post("/recurring/sync");

export const deleteRecurringExpense = (id) => api.delete(`/recurring/${id}`);
