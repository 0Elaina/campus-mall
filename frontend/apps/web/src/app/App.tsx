import { useEffect } from 'react'
import { TooltipProvider } from '@campus-mall/ui/components/tooltip'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { useSyncCurrentAccount } from '@/features/auth/hooks'
import { clearLocalSession, http, queryClient } from '@/lib/runtime'
import { router } from '@/router'

function SessionSync() {
  useSyncCurrentAccount()
  return null
}

export default function App() {
  useEffect(() => {
    http.setUnauthorizedHandler(() => {
      clearLocalSession()
      void router.navigate('/login', { replace: true })
    })
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <SessionSync />
          <RouterProvider router={router} />
          <Toaster position="top-center" richColors closeButton />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}
