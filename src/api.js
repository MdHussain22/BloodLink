import axios from "axios";
const api = axios.create({ baseURL: "/api", timeout: 30000 });
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("bloodlink_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export default api;
api.interceptors.response.use(
  (response) => {
    const sent = response.config.headers.Authorization;
    const token = sessionStorage.getItem("bloodlink_token");
    if (sent !== (token ? "Bearer " + token : undefined))
      throw Error("Session changed");
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && error.config?.headers.Authorization) {
      sessionStorage.removeItem("bloodlink_token");
      window.location.reload();
    }
    return Promise.reject(error);
  },
);
