import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function LogoIntro({ onComplete }: { onComplete?: () => void }) {
  const [stage, setStage] = useState<'intro' | 'active' | 'out' | 'done'>('intro')

  useEffect(() => {
    // Stage 1: lines & circuits start drawing, glow builds (0 -> 800ms)
    // Stage 2: emblem expands, text shines (800ms -> 2200ms)
    // Stage 3: smooth zoom out & fade transition to main page (2200ms -> 2800ms)
    const t1 = setTimeout(() => setStage('active'), 200)
    const t2 = setTimeout(() => setStage('out'), 2300)
    const t3 = setTimeout(() => {
      setStage('done')
      onComplete?.()
    }, 2900)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [onComplete])

  return (
    <AnimatePresence>
      {stage !== 'done' && (
        <motion.div
          key="logo-intro"
          initial={{ opacity: 1 }}
          animate={{ opacity: stage === 'out' ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0c0e17] text-white select-none pointer-events-none"
        >
          {/* Ambient dynamic glow blobs in brand palette (Electric Blue, Emerald Green, Violet) */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <motion.div
              animate={{
                scale: [0.8, 1.25, 1],
                opacity: [0.2, 0.45, 0.25],
                rotate: [0, 45, 90],
              }}
              transition={{ duration: 3, ease: 'easeInOut' }}
              className="absolute -top-[15%] -left-[10%] w-[55vw] h-[55vw] rounded-full bg-gradient-to-br from-[#025a9e]/30 to-[#4e8c25]/20 blur-[100px]"
            />
            <motion.div
              animate={{
                scale: [1, 1.3, 0.9],
                opacity: [0.25, 0.5, 0.3],
                rotate: [0, -60, -120],
              }}
              transition={{ duration: 3, ease: 'easeInOut' }}
              className="absolute -bottom-[15%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-tl from-[#6f55c6]/30 to-[#025a9e]/25 blur-[110px]"
            />
          </div>

          {/* Central Logo Container with Cyber-Neural Particle Circuits & Rings */}
          <div className="relative flex flex-col items-center justify-center">
            {/* Outer Neural Pulse Ring 1 */}
            <motion.div
              initial={{ scale: 0.3, opacity: 0, rotate: -45 }}
              animate={{
                scale: stage === 'out' ? 1.5 : [0.6, 1.05, 1],
                opacity: stage === 'out' ? 0 : [0, 0.8, 0.6],
                rotate: 180,
              }}
              transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1] }}
              className="absolute w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] rounded-full border border-dashed border-[#025a9e]/40 pointer-events-none"
            />

            {/* Orbiting Tech Particles Ring 2 */}
            <motion.div
              initial={{ scale: 0.2, opacity: 0, rotate: 0 }}
              animate={{
                scale: stage === 'out' ? 1.8 : 1,
                opacity: stage === 'out' ? 0 : [0, 0.9, 0.5],
                rotate: 360,
              }}
              transition={{ duration: 2.8, ease: 'linear' }}
              className="absolute w-[330px] h-[330px] sm:w-[420px] sm:h-[420px] rounded-full border border-[#4e8c25]/25 pointer-events-none"
            >
              <div className="absolute -top-1.5 left-1/2 w-3 h-3 rounded-full bg-[#0288d1] shadow-[0_0_12px_#0288d1]" />
              <div className="absolute -bottom-1.5 left-1/2 w-3 h-3 rounded-full bg-[#5bb02b] shadow-[0_0_12px_#5bb02b]" />
            </motion.div>

            {/* Glowing Backdrop Aura */}
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{
                scale: stage === 'out' ? 2 : [0.6, 1.15, 1],
                opacity: stage === 'out' ? 0 : [0, 0.85, 0.65],
              }}
              transition={{ duration: 2, ease: 'easeOut' }}
              className="absolute w-48 h-48 sm:w-64 sm:h-64 rounded-full bg-gradient-to-r from-[#025a9e]/40 via-[#4e8c25]/40 to-[#025a9e]/40 blur-2xl pointer-events-none"
            />

            {/* Animated Logo Badge */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0, y: 15 }}
              animate={{
                scale: stage === 'out' ? 1.15 : 1,
                opacity: stage === 'out' ? 0 : 1,
                y: stage === 'out' ? -10 : 0,
              }}
              transition={{
                duration: 1.2,
                ease: [0.34, 1.56, 0.64, 1],
              }}
              className="relative z-10 w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-white p-2.5 shadow-[0_0_50px_rgba(2,90,158,0.35),0_0_90px_rgba(78,140,37,0.25)] flex items-center justify-center overflow-hidden"
            >
              {/* Shimmer sweep effect passing across the logo */}
              <motion.div
                initial={{ x: '-150%' }}
                animate={{ x: '180%' }}
                transition={{ delay: 0.6, duration: 1.2, ease: [0.25, 1, 0.5, 1] }}
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent skew-x-[-25deg] pointer-events-none z-20"
              />

              <img
                src="/aicoe-logo-circle.png"
                alt="AICOE Logo"
                className="w-full h-full object-contain relative z-10 drop-shadow-sm"
              />
            </motion.div>

            {/* Elegant Subtitle with Staggered Neural Reveal */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{
                opacity: stage === 'out' ? 0 : 1,
                y: stage === 'out' ? -15 : 0,
              }}
              transition={{ delay: 0.7, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 text-center relative z-10"
            >
              <div className="flex items-center justify-center gap-2">
                <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-[#025a9e]" />
                <span className="font-mono text-xs sm:text-sm tracking-[0.28em] font-semibold text-[#8eb5ff] uppercase">
                  AI Center of Excellence
                </span>
                <span className="h-[1px] w-8 bg-gradient-to-l from-transparent to-[#4e8c25]" />
              </div>
              <p className="mt-2 text-xs text-slate-400 font-mono tracking-wider opacity-85">
                Empowering Minds · Building AI · Shaping the Future
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
