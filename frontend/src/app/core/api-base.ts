// The API base URL. In development the local .NET API runs on 5052.
// In production this points at the deployed API service.
export const API_BASE = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:5052'
  : 'https://fleetflow-api.onrender.com';
