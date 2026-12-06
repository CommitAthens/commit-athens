export default function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return <img className={`photo ${className}`} src={src} alt={alt} loading="lazy" />
}
