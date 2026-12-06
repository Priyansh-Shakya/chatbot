import { api } from "@/core/api/client";
import type { Profile, ProfileUpdate, Usage } from "../domain/types";

export const profileRepo = {
  get: () => api<Profile>("/me"),
  update: (body: ProfileUpdate) => api<Profile>("/me", { method: "PATCH", body }),
  confirmAdult: () => api<Profile>("/me/age-confirmation", { method: "POST", body: { confirmed_adult: true } }),
  usage: () => api<Usage>("/me/usage"),
  remove: () => api<void>("/me", { method: "DELETE" }),
};
