import api from "./axios";

export const getInsights = (month) =>
  api.get(`/insights${month ? `?month=${month}` : ""}`);
