import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

export const tokenManager = {
  /** The saved token, or null if there is none or the secure store can't be read. */
  async getToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch (err) {
      console.warn("Reading the saved token failed:", err);
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },

  async deleteToken(): Promise<void> {
    // Try both even if the first fails, so a sign-out never leaves the user stuck
    await Promise.allSettled([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
  },

  /** False when there is no token or the store can't be read: the user signs in again. */
  async isAuthenticated(): Promise<boolean> {
    return (await this.getToken()) !== null;
  },
};
