export const E2E_PORTS = {
  backend: 18080,
  web: 15173,
  admin: 15174,
} as const

export const E2E_URLS = {
  backend: `http://127.0.0.1:${E2E_PORTS.backend}`,
  web: `http://127.0.0.1:${E2E_PORTS.web}`,
  admin: `http://127.0.0.1:${E2E_PORTS.admin}`,
} as const

export const E2E_ACCOUNTS = {
  customer: {
    username: 'demo_student',
    password: 'Demo@123456',
  },
  admin: {
    username: 'e2e_admin',
    password: 'Admin@123456',
  },
} as const
