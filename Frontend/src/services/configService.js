import api from './api';

export const configService = {
  // Full public config (legal text, support info, integrations...). Heavy — only for pages that need it.
  getSettings: async () => {
    try {
      const response = await api.get('/public/config');
      return response.data;
    } catch (error) {
      console.error('Error getting public settings', error);
      // No made-up rates: when the admin config can't be loaded callers must treat it as unavailable.
      return { success: false, settings: {} };
    }
  },

  // Money settings only (GST, platform fee, visit charge). Small and fast — use this on billing/checkout screens.
  getPricingSettings: async () => {
    try {
      const response = await api.get('/public/config', { params: { scope: 'pricing' } });
      return response.data;
    } catch (error) {
      console.error('Error getting pricing settings', error);
      return { success: false, settings: {} };
    }
  }
};
