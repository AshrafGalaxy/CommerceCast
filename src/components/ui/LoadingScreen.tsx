'use client';

import { motion } from 'framer-motion';
import { Logo } from '@/components/ui/Logo';

export function LoadingScreen({ message = 'Loading CommerceCast...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-6 select-none">
      <div className="flex flex-col items-center space-y-5 text-center">
        <Logo className="w-10 h-10 text-primary" />

        <div className="w-40 h-1 bg-muted rounded-full overflow-hidden">
          <motion.div
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
            className="w-1/2 h-full bg-primary/80 rounded-full"
          />
        </div>

        <p className="text-xs font-medium text-muted-foreground tracking-tight">
          {message}
        </p>
      </div>
    </div>
  );
}
