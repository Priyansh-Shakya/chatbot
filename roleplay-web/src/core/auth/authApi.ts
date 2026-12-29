import { api } from "@/core/api/client";

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  expires_at?: number;
  user?: any;
  [key: string]: any;
}

export const authApi = {
  async signup(email: string, password: string, data?: Record<string, any>): Promise<AuthResponse> {
    return api<AuthResponse>("/auth/signup", {
      method: "POST",
      body: { email, password, data },
    });
  },

  async signin(email: string, password: string): Promise<AuthResponse> {
    return api<AuthResponse>("/auth/signin", {
      method: "POST",
      body: { email, password },
    });
  },

  async refresh(refreshToken: string): Promise<AuthResponse> {
    return api<AuthResponse>("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      skipAuth: true,
    });
  },

  async logout(): Promise<void> {
    return api<void>("/auth/logout", {
      method: "POST",
    });
  },

  async getMe(): Promise<any> {
    return api<any>("/auth/me", {
      method: "GET",
    });
  },

  async recover(email: string): Promise<any> {
    return api<any>("/auth/recover", {
      method: "POST",
      body: { email },
    });
  },

  async updateUser(updates: { password?: string; email?: string; data?: Record<string, any> }): Promise<any> {
    return api<any>("/auth/user", {
      method: "PUT",
      body: updates,
    });
  },
};
