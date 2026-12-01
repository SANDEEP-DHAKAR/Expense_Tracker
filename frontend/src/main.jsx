import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import AuthProvider from "./context/AuthContext";
import ThemeProvider from "./context/ThemeContext";
import { Toaster } from "react-hot-toast";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <ThemeProvider>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          className:
            "!rounded-xl !border !border-slate-200/90 !bg-white !text-slate-900 !text-sm !font-semibold !shadow-lg dark:!border-slate-800 dark:!bg-slate-900 dark:!text-slate-100",
        }}
      />
    </ThemeProvider>
  </AuthProvider>
);
