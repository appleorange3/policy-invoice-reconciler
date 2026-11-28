/**
 * API client for the Invoice Reconciler backend.
 * Uses axios with interceptors for error handling.
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import type {
  ReconciliationResult,
  AuditRecord,
  AuditStats,
  ReconcileRequest,
} from '@/types';

// Vite provides ImportMetaEnv interface
declare global {
  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => config,
      (error: AxiosError) => Promise.reject(error)
    );

    // Response interceptor - unwrap data
    this.client.interceptors.response.use(
      (response: AxiosResponse) => response.data,
      (error: AxiosError<{ detail: string }>) => {
        const message = error.response?.data?.detail || error.message || 'Unknown error';
        return Promise.reject(new Error(message));
      }
    );
  }

  /**
   * Reconcile a single invoice by ID
   */
  async reconcileInvoice(invoiceId: string): Promise<ReconciliationResult> {
    return this.client.post('/reconcile', { invoice_id: invoiceId } as ReconcileRequest);
  }

  /**
   * Get all audit records
   */
  async getAuditLog(): Promise<AuditRecord[]> {
    return this.client.get('/audit');
  }

  /**
   * Get audit statistics
   */
  async getAuditStats(): Promise<AuditStats> {
    return this.client.get('/stats');
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ status: string }> {
    return this.client.get('/health');
  }
}

// Export singleton instance
export const api = new ApiClient();

// Export class for testing
export { ApiClient };