import axios from 'axios'; import {io} from 'socket.io-client';
export const API = import.meta.env.VITE_API || 'http://localhost:5000';
export const api = axios.create({baseURL: API + '/api'});
api.interceptors.request.use(c => { const t = localStorage.getItem('sh_token'); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
export const connect = t => io(API, {auth: {token: t}});
export const errMsg = e => e.response?.data?.error || e.message;
