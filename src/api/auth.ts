import { Preferences } from '@capacitor/preferences';
import api from './client';

export const login = async (phone: string, otp: string) => {
  const res = await api.post("/auth/login", { phone, otp });
  const data = res.data;

  if (data.token) {
    await Preferences.set({ key: 'token', value: data.token });
    await Preferences.set({ key: 'client', value: JSON.stringify(data.client) });
  }

  return data;
};

export const logout = async () => {
  await Preferences.remove({ key: 'token' });
  await Preferences.remove({ key: 'client' });
};

export const generateOtp = async (phone: string) => {
  const res = await api.post("/auth/otp", { phone });
  return res.data;
};
