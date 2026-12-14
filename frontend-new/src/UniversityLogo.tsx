export default function UniversityLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src="/universal-ai-university-logo.png"
      alt="Universal Ai University"
      className={`h-auto object-contain ${className}`}
    />
  )
}
