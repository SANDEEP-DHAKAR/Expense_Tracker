import api from "./axios";

export const getGoals = () => api.get("/goals");

export const createGoal = (data) => api.post("/goals", data);

export const updateGoal = (id, data) => api.put(`/goals/${id}`, data);

export const addGoalTransaction = (id, data) =>
  api.post(`/goals/${id}/transactions`, data);

export const deleteGoalTransaction = (goalId, txId) =>
  api.delete(`/goals/${goalId}/transactions/${txId}`);

export const deleteGoal = (id) => api.delete(`/goals/${id}`);
