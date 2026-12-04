/// <reference types="vite/client" />
/**
 * API Client for VitalityTracker Backend
 * Handles all communication with Express API
 * Manages JWT tokens and authenticated requests
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3021/api';

class APIClient {
  constructor() {
    this.token = localStorage.getItem('auth_token');
    this.entities = {
      User: new EntityAPI('auth', this),
      DailyReport: new EntityAPI('daily-reports', this),
      Measurement: new EntityAPI('measurements', this),
      FoodItem: new EntityAPI('foods', this),
    };
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  getToken() {
    return this.token;
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  async submitFeedback(message, rating = null) {
    return this.request('POST', '/feedback', { message, rating });
  }

  getHeaders(includeAuth = true) {
    const headers = {
      'Content-Type': 'application/json',
    };

    if (includeAuth && this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    return headers;
  }

  async request(method, endpoint, data = null, includeAuth = true) {
    const token = includeAuth ? this.token : null;
    const options = { method, headers: this.getHeaders(includeAuth) };

    if (data) options.body = JSON.stringify(data);
    // Bound network waits so the UI can recover from an unreachable or cold backend.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let response;
    try {
      response = await fetch(`${API_URL}${endpoint}`, { ...options, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Connection timed out. Please try again.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 401 && token && token === this.token) {
      this.clearToken();
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('vitality-session-ended'));
    }
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw Object.assign(new Error(error?.error || `API error: ${response.status}`), { code: error?.code });
    }

    return response.json();
  }
}

class EntityAPI {
  constructor(endpoint, client) {
    this.endpoint = endpoint;
    this.client = client;
  }

  async list(sortBy = '-date', limit = 100) {
    return this.client.request('GET', `/${this.endpoint}?limit=${limit}`);
  }

  async filter(query) {
    // Convert query object to URL params
    const params = new URLSearchParams(query).toString();
    const response = await this.client.request('GET', `/${this.endpoint}?${params}`);
    return Array.isArray(response) ? response : [];
  }

  async create(data) {
    return this.client.request('POST', `/${this.endpoint}`, data);
  }

  async update(id, data) {
    return this.client.request('PUT', `/${this.endpoint}/${id}`, data);
  }

  async delete(id) {
    return this.client.request('DELETE', `/${this.endpoint}/${id}`);
  }

  // Auth-specific methods
  async register(email, password, name) {
    const data = await this.client.request('POST', '/auth/register', { email, password, name }, false);
    if (data.token) {
      this.client.setToken(data.token);
    }
    return data;
  }

  async login(email, password) {
    const data = await this.client.request('POST', '/auth/login', { email, password }, false);
    if (data.token) {
      this.client.setToken(data.token);
    }
    return data;
  }

  async forgotPassword(email) {
    return this.client.request('POST', '/auth/forgot-password', { email }, false);
  }

  async resetPassword(token, newPassword) {
    return this.client.request('POST', '/auth/reset-password', { token, newPassword }, false);
  }
}

export const apiClient = new APIClient();
