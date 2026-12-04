const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export const apiRequest = async (path, options = {}) => {
    const token = localStorage.getItem("access_token");

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        let message = "Сталася помилка під час запиту";
        if (typeof data?.detail === "string") {
            message = data.detail;
        } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
            message = data.detail[0].msg;
        } else if (data?.detail?.message) {
            message = data.detail.message;
        }
        throw new Error(message);
    }

    return data;
};