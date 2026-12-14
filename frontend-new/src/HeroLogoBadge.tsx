import { useState } from 'react'
import { motion } from 'framer-motion'

export default function HeroLogoBadge({ compact = false }: { compact?: boolean }) {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="relative flex items-center justify-start py-2 cursor-pointer group select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Dynamic ambient pulsing glow */}
      <motion.div
        animate={{
          scale: hovered ? [1.1, 1.25, 1.15] : [1, 1.12, 1],
          opacity: hovered ? 0.55 : 0.28,
        }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -inset-3 rounded-full bg-gradient-to-tr from-[#025a9e]/30 via-[#4e8c25]/25 to-[#6f55c6]/20 blur-xl pointer-events-none"
      />

      {/* Orbiting Tech Circuit Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
        className={`absolute rounded-full border border-dashed border-[#025a9e]/30 pointer-events-none ${
          compact ? 'w-[96px] h-[96px]' : 'w-[140px] h-[140px] sm:w-[160px] sm:h-[160px]'
        }`}
      >
        <span className="absolute -top-1 left-1/2 w-2 h-2 rounded-full bg-[#0288d1] shadow-[0_0_8px_#0288d1]" />
        <span className="absolute -bottom-1 left-1/2 w-2 h-2 rounded-full bg-[#4e8c25] shadow-[0_0_8px_#4e8c25]" />
      </motion.div>

      {/* Secondary Counter-Rotating Ring */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
        className={`absolute rounded-full border border-dotted border-[#4e8c25]/25 pointer-events-none ${
          compact ? 'w-[114px] h-[114px]' : 'w-[164px] h-[164px] sm:w-[188px] sm:h-[188px]'
        }`}
      />

      {/* Interactive Main Logo Card */}
      <motion.div
        whileHover={{ scale: 1.05, rotate: 1.5 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 350, damping: 22 }}
        className={`relative z-10 rounded-full bg-white shadow-[0_10px_28px_-8px_rgba(20,16,43,0.18),0_4px_14px_rgba(2,90,158,0.12)] border border-black/[0.06] flex items-center justify-center overflow-hidden ${
          compact ? 'w-20 h-20 p-1.5' : 'w-28 h-28 sm:w-32 sm:h-32 p-2'
        }`}
      >
        {/* Shimmer light sweep on hover */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent skew-x-[-25deg] -translate-x-[150%] group-hover:translate-x-[150%] transition-transform duration-1000 ease-out pointer-events-none z-20" />

        <img
          src="/aicoe-logo-circle.png"
          alt="AICOE Center of Excellence"
          className="w-full h-full object-contain relative z-10"
        />
      </motion.div>
    </div>
  )
}
