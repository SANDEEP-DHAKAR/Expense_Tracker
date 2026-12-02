import { useEffect, useState } from "react";
import { logoutUser } from "../api/auth";
import { getProfile } from "../api/profile";
import { setCurrencyPreferences } from "../utils/format";
import { AuthContext } from "./AuthContextValue";

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let parsedStored = null;
    try {
      const storedUser = localStorage.getItem("user");
      parsedStored = storedUser ? JSON.parse(storedUser) : null;
      setUser(parsedStored);
    } catch (error) {
      console.warn("Invalid user in localStorage", error);
      localStorage.removeItem("user");
      setUser(null);
    } finally {
      setLoading(false);
    }

    if (parsedStored?.accessToken) {
      getProfile()
        .then((res) => {
          const prefs = res?.data?.data?.preferences;
          if (prefs?.currency) {
            setCurrencyPreferences(prefs.currency, prefs.locale);
          }
        })
        .catch(() => null);
    }

    const handleAuthRefreshed = (event) => {
      if (event.detail) {
        setUser(event.detail);
      }
    };

    const handleAuthLogout = () => {
      setUser(null);
    };

    window.addEventListener("auth-token-refreshed", handleAuthRefreshed);
    window.addEventListener("auth-logout", handleAuthLogout);

    return () => {
      window.removeEventListener("auth-token-refreshed", handleAuthRefreshed);
      window.removeEventListener("auth-logout", handleAuthLogout);
    };
  }, []);

  const login = (data) => {
    localStorage.setItem("user", JSON.stringify(data));
    setUser(data);
    if (data?.accessToken) {
      getProfile()
        .then((res) => {
          const prefs = res?.data?.data?.preferences;
          if (prefs?.currency) {
            setCurrencyPreferences(prefs.currency, prefs.locale);
          }
        })
        .catch(() => null);
    }
  };

  const updateUserProfile = (updatedProfile, preferences) => {
    if (preferences?.currency) {
      setCurrencyPreferences(preferences.currency, preferences.locale);
    }
    setUser((prev) => {
      if (!prev) return prev;
      const nextUserObj = prev.user
        ? { ...prev, user: { ...prev.user, ...updatedProfile } }
        : { ...prev, ...updatedProfile };
      localStorage.setItem("user", JSON.stringify(nextUserObj));
      return nextUserObj;
    });
  };

  const logout = async () => {
    try {
      const storedUser = localStorage.getItem("user");
      const parsedUser = storedUser ? JSON.parse(storedUser) : null;
      const refreshToken = parsedUser?.refreshToken;

      if (refreshToken) {
        await logoutUser({ refreshToken }).catch((error) => {
          console.warn("Logout API failed", error);
        });
      }
    } catch (err) {
      console.warn("Logout parse error", err);
    } finally {
      localStorage.removeItem("user");
      localStorage.removeItem("app_currency");
      localStorage.removeItem("app_locale");
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, updateUserProfile, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
