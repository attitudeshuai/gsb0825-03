import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const authAPI = {
  login: (data: { username: string; password: string }) =>
    api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  changePassword: (data: { oldPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
}

export const equipmentAPI = {
  list: (params?: any) => api.get('/equipment', { params }),
  get: (id: number) => api.get(`/equipment/${id}`),
  create: (data: any) => api.post('/equipment', data),
  update: (id: number, data: any) => api.put(`/equipment/${id}`, data),
  delete: (id: number) => api.delete(`/equipment/${id}`),
  scrap: (id: number, data: any) => api.post(`/equipment/${id}/scrap`, data),
  stats: () => api.get('/equipment/stats/summary'),
}

export const maintenanceAPI = {
  list: (params?: any) => api.get('/maintenance', { params }),
  get: (id: number) => api.get(`/maintenance/${id}`),
  create: (data: any) => api.post('/maintenance', data),
  update: (id: number, data: any) => api.put(`/maintenance/${id}`, data),
  delete: (id: number) => api.delete(`/maintenance/${id}`),
  start: (id: number) => api.post(`/maintenance/${id}/start`),
  execute: (id: number, data: any) =>
    api.post(`/maintenance/${id}/execute`, data),
  cancel: (id: number, data: any) => api.post(`/maintenance/${id}/cancel`, data),
  reminders: (params?: any) => api.get('/maintenance/reminders/due', { params }),
  stats: () => api.get('/maintenance/stats/summary'),
}

export const repairAPI = {
  list: (params?: any) => api.get('/repair', { params }),
  get: (id: number) => api.get(`/repair/${id}`),
  create: (data: any) => api.post('/repair', data),
  update: (id: number, data: any) => api.put(`/repair/${id}`, data),
  delete: (id: number) => api.delete(`/repair/${id}`),
  assign: (id: number, data: any) => api.post(`/repair/${id}/assign`, data),
  start: (id: number) => api.post(`/repair/${id}/start`),
  complete: (id: number, data: any) => api.post(`/repair/${id}/complete`, data),
  cancel: (id: number, data: any) => api.post(`/repair/${id}/cancel`, data),
  stats: () => api.get('/repair/stats/summary'),
}

export const userAPI = {
  list: (params?: any) => api.get('/users', { params }),
  get: (id: number) => api.get(`/users/${id}`),
  create: (data: any) => api.post('/users', data),
  update: (id: number, data: any) => api.put(`/users/${id}`, data),
  delete: (id: number) => api.delete(`/users/${id}`),
}

export default api
