import api from "./axios";

export const getProfile = () => api.get("/profile");

export const updateProfile = (data) => api.put("/profile", data);

export const updateUpiId = (upiId) => api.patch("/profile/upi", { upiId });

export const changePassword = (data) => api.put("/profile/password", data);

export const revokeAllSessions = () => api.post("/profile/sessions/revoke-all");

export const exportFullBackup = () =>
  api.get("/profile/export-all", { responseType: "blob" });
