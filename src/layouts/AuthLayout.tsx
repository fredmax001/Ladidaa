import { Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useThemeStore } from '@/store/themeStore';

const AuthLayout = () => {
  useAnalytics();
  const { isDark } = useThemeStore();
  return (
    <div className="min-h-dvh bg-[#fffacd] dark:bg-black text-black dark:text-white relative flex items-center justify-center overflow-x-clip overflow-y-auto py-10 safe-area-pt safe-area-pb transition-colors duration-200">
      {/* Redesigned Ladidaa Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {/* Dark-mode atmospheric stage photo */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-0 dark:opacity-20 transition-opacity duration-300"
          style={{ backgroundImage: "url('/web-hero/C48A0758.jpg')" }}
        />

        {/* Base directional gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#fffacd] via-[#f7efaf] to-[#efe08c] dark:from-black dark:via-[#080202]/90 dark:to-[#1a0301]/95" />

        {/* Bold diagonal architectural crimson band */}
        <div
          className="absolute -top-1/3 -right-1/4 w-[85vw] h-[85vw] max-w-[58rem] max-h-[58rem] rounded-full opacity-90 dark:opacity-35"
          style={{
            background:
              'radial-gradient(circle at 40% 40%, rgba(184, 17, 4, 0.24) 0%, rgba(184, 17, 4, 0.08) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-1/3 -left-1/4 w-[80vw] h-[80vw] max-w-[52rem] max-h-[52rem] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 60% 60%, rgba(184, 17, 4, 0.22) 0%, rgba(184, 17, 4, 0.05) 48%, transparent 72%)',
          }}
        />

        {/* Concentric soundwave / vinyl rings */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            animate={{ scale: [1, 1.04, 1], opacity: [0.18, 0.28, 0.18] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="w-[34rem] h-[34rem] rounded-full border border-[#b81104]/25 dark:border-[#fffacd]/15"
          />
          <motion.div
            animate={{ scale: [1.03, 0.99, 1.03], opacity: [0.12, 0.2, 0.12] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-[46rem] h-[46rem] rounded-full border border-[#b81104]/15 dark:border-[#b81104]/30"
          />
          <div className="absolute w-[58rem] h-[58rem] rounded-full border border-black/5 dark:border-white/5" />
        </div>

        {/* Subtle editorial watermark */}
        <div className="hidden md:flex absolute bottom-6 left-8 items-center gap-3 text-[0.6875rem] font-extrabold tracking-[0.35em] uppercase text-[#b81104]/35 dark:text-[#fffacd]/20 select-none">
          <span>Ladidaa</span>
          <span className="w-8 h-[1.5px] bg-current" />
          <span>LAYF NA ENJƆYMƐNT</span>
        </div>
      </div>

      {/* Content */}
      <div className="relative z-10 w-full max-w-md px-4 sm:px-6 my-auto">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-6 md:mb-8"
        >
          <Link to="/" className="inline-block">
            <img
              src={isDark ? "/logo-dark.png" : "/logo-light.png"}
              alt="Ladidaa"
              className="h-12 md:h-16 w-auto mx-auto object-contain drop-shadow-sm"
            />
          </Link>
        </motion.div>

        {/* Auth Form Container */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="relative overflow-hidden bg-[#fffacd]/95 dark:bg-[#0d0d0d]/90 backdrop-blur-xl border border-[#b81104]/25 dark:border-[#fffacd]/15 rounded-2xl p-5 sm:p-8 shadow-[0_20px_60px_rgba(184,17,4,0.14)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#b81104] via-[#b81104]/70 to-[#b81104] dark:from-[#b81104] dark:via-[#fffacd] dark:to-[#b81104]" />
          <Outlet />
        </motion.div>

        {/* Back to Home */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="text-center mt-6"
        >
          <Link 
            to="/" 
            className="text-black/65 dark:text-gray-400 hover:text-[#b81104] dark:hover:text-[#fffacd] transition-colors text-sm font-medium"
          >
            ← Back to Home
          </Link>
        </motion.div>
      </div>
    </div>
  );
};

export default AuthLayout;
