export default function UniversityLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src="/universal-ai-university-logo.png"
      alt="Universal AI University"
      className={`h-auto object-contain ${className}`}
    />
  )
}
