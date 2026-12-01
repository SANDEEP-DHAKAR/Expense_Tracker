import api from "./axios";

export const getInsights = (month) =>
  api.get(`/insights${month ? `?month=${month}` : ""}`);

export const getCalendarHeatmap = (month) =>
  api.get(`/insights/calendar${month ? `?month=${month}` : ""}`);

export const getMonthlyStatement = (month) =>
  api.get(`/insights/statement${month ? `?month=${month}` : ""}`);
