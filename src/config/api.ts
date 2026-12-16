import axios from "axios";
import { Platform } from "react-native";
import { auth } from "./firebase";

// Backend API URL

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "android"
    ? "http://10.0.2.2:5000/api/v1"
    : "http://localhost:5000/api/v1");

// Axios Instance

const api = axios.create({
  baseURL: API_URL,

  timeout: 15000,

  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically Attach Firebase Token

api.interceptors.request.use(
  async (config) => {
    const user = auth.currentUser;

    if (user) {
      const token = await user.getIdToken();

      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  },
);

// Response Handler

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (__DEV__) {
      console.warn("API Error:", error.response?.status || error.code);
    }

    return Promise.reject(error);
  },
);

export default api;
